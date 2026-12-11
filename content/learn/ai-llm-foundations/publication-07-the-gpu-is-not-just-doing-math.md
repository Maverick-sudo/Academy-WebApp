# The GPU Is Not Just Doing Math: Understanding LLM Inference Through Kernels, Memory and Hardware Utilization

*Why the fastest model on paper isn't necessarily the fastest model in practice.*

**AI, LLMs & Neural Networks: Transformers and Inference · Publication 07 of 10**

---

Run two models on the same machine, with the same software. One has 7.6 billion parameters. The other has 30.5 billion. Which generates text faster?

On an NVIDIA DGX Spark running llama.cpp, both stored in the same 8-bit format, the 30.5-billion-parameter model produced **61 tokens per second** and the 7.6-billion one produced **29** ([llama.cpp DGX Spark results](https://github.com/ggml-org/llama.cpp/blob/master/benches/dgx-spark/dgx-spark.md)). The model four times larger was twice as fast.

Nothing is broken. Parameter count describes a model's *size*. Speed depends on what the hardware has to *do* for each token: how much arithmetic, how many bytes moved, from where, in how many separate pieces of work, and how much of the chip stays busy while it happens.

This article is about that gap. It is not a CUDA tutorial. It is a mental model you can use to predict, measure and explain inference speed.

> **How to read the evidence labels**
> **VERIFIED**: checked against primary documentation. **MEASURED**: a published benchmark with a stated command and configuration (run by others, not by me). **CALCULATED**: my arithmetic from stated inputs. **REPORTED**: a vendor specification or secondary claim. **HYPOTHESIS**: a plausible explanation that has not been tested. **UNKNOWN / UNRESOLVED**: the data does not answer it.

---

## 01. The GPU is an execution system, not a calculator

A GPU is a collection of many small processors that share a memory system. NVIDIA calls them **Streaming Multiprocessors (SMs)**; AMD calls them **Compute Units (CUs)**.

Your program does not hand the GPU "a matrix multiplication". It hands it a **kernel**: a function that thousands of **threads** run at once, each on a different piece of data.

- Threads are grouped into **blocks**, and each block runs on one SM.
- Inside a block, NVIDIA hardware executes threads in bundles of 32 called **warps**. AMD's equivalent bundle is 64 threads on its data-centre (CDNA) chips and 32 on its graphics (RDNA) chips.
- The threads in a warp execute the same instruction together. If they take different branches of an `if`, the lanes not on the current path sit idle.

**VERIFIED:** [NVIDIA CUDA programming model](https://docs.nvidia.com/cuda/cuda-programming-guide/01-introduction/programming-model.html), [AMD HIP hardware implementation](https://rocm.docs.amd.com/projects/HIP/en/develop/understand/hardware_implementation.html).

![GPU execution model](p07-fig1-gpu-execution.png)
*Figure 1. A kernel is split into thread blocks, blocks are assigned to SMs, and each SM executes warps.*

The key trick is **latency hiding**. Reading from the GPU's main memory is slow compared with arithmetic. So when one warp is waiting for data, the SM switches to another warp that is ready. A GPU is fast not because any single thread is fast, but because there is usually other work to do during the wait.

That only works if there *is* other work, and if the memory system can deliver data quickly enough to feed it.

**What it explains:** why a chip with enormous peak throughput can deliver a small fraction of it on a small or awkwardly shaped task.

---

## 02. Compute-bound or memory-bound?

Picture a kitchen. The chefs are the arithmetic units. The corridor to the pantry is memory bandwidth. If each ingredient fetched is used in a hundred operations, the chefs are the limit. If each ingredient is used twice and thrown away, the corridor is the limit, and hiring more chefs changes nothing.

The number that captures this is **arithmetic intensity** (also called operational intensity):

```
AI = FLOPs / Bytes

AI     arithmetic intensity (operations per byte)
FLOPs  arithmetic operations the kernel performs
Bytes  bytes it moves to and from the memory level being studied
       (here: GPU device memory)
```

The **Roofline model** turns this into two ceilings ([Williams, Waterman and Patterson](https://www2.eecs.berkeley.edu/Pubs/TechRpts/2008/EECS-2008-134.pdf), **VERIFIED**):

```
Compute ceiling:   Performance <= P_peak
Memory ceiling:    Performance <= AI x BW

Together:          Performance <= min(P_peak, AI x BW)

Performance  attainable operations per second
P_peak       peak arithmetic rate for the data type and units used (ops/s)
BW           peak bandwidth of the memory level (bytes/s)
AI           operations per byte, as above
```

> **Important.** This is an *upper bound*, not a prediction. It assumes perfect overlap of computation and data movement, and ignores latency, kernel launch cost, and anything outside the one memory level chosen. Real kernels sit below the roof. The point where the two ceilings meet is called the **ridge point**: below that intensity you are memory-bound, above it compute-bound.

### Where LLM inference sits

Take Llama 2 7B in the 4-bit `Q4_0` format on an RTX 4090. Assume two operations (a multiply and an add) per parameter per token, and count only weight reads.

- The file is about 3.82 GB for 6.74 billion parameters, or 0.567 bytes per parameter.
- Generating **one token** reads those weights once: AI ≈ 2 / 0.567 ≈ **3.5 operations per byte**.
- Processing **512 prompt tokens in one pass** reuses the same weights 512 times: AI ≈ **1,800**.

The RTX 4090's ridge point is about 82 for its ordinary 32-bit floating-point peak and about 655 for its 8-bit Tensor Core peak. So single-request generation is far into memory-bound territory, and 512-token prompt processing is far into compute-bound territory. (**CALCULATED**, from [NVIDIA's Ada whitepaper](https://images.nvidia.com/aem-dam/Solutions/geforce/ada/nvidia-ada-gpu-architecture.pdf) specifications.)

![Roofline](p07-fig2-roofline.png)
*Figure 2. The same model on the same GPU lands on opposite sides of the roofline. Measured points are from the llama.cpp CUDA scoreboard; operation counts are calculated.*

Notice that neither point touches its ceiling. The measured prompt rate works out to about 162 trillion operations per second, roughly 24% of the 8-bit peak. That is above the card's ordinary FP32 peak, so faster units must be involved, but I have not verified which kernel path ran. A roof tells you what is impossible, not what you will get.

**How to recognise it:** raise the GPU's compute capability and see whether the speed follows. If it barely moves, look at memory. The next two sections show exactly that.

---

## 03. The memory hierarchy

"GPU memory" is not one thing. It is a ladder, from tiny and fast to large and comparatively slow.

![Memory hierarchy](p07-fig3-memory-hierarchy.png)
*Figure 3. The hierarchy on an RTX 4090. Capacities are chip-wide totals from NVIDIA's Ada whitepaper.*

| Level | What it is | RTX 4090 total (**REPORTED**) |
|---|---|---|
| Registers | Each thread's working values | 32 MB |
| Shared memory / L1 | Per-SM scratchpad and cache | 16 MB |
| L2 cache | Shared by all SMs | 72 MB |
| Device memory (VRAM) | GDDR6X on this card, HBM on data-centre cards | 24 GB, 1,008 GB/s |

AMD uses different names and arrangements: the per-CU scratchpad is the **Local Data Share (LDS)**, and RDNA chips have an extra cache level ([AMD HIP docs](https://rocm.docs.amd.com/projects/HIP/en/develop/understand/hardware_implementation.html), **VERIFIED**). Sizes differ across generations of both vendors.

Two properties of this ladder matter more than the exact numbers.

**Capacity is not bandwidth.** Capacity decides whether a model *fits*. Bandwidth decides how fast it can be *read*. For weights alone:

```
Weight memory ≈ N_params x bytes_per_param

7 billion parameters x 2 bytes (FP16)  ≈ 14 GB
Llama 2 7B Q4_0 (6.74 B x 0.567)       ≈ 3.8 GB
```

> **Warning.** This is weight storage, not total VRAM use. The KV cache, activation buffers, the runtime and memory fragmentation all come on top. None of the benchmarks used here report total VRAM consumption, so it is **UNKNOWN** for them.

**Weights do not fit in cache.** 3.8 GB of weights against 72 MB of L2 means that every generated token pulls essentially all of those weights from device memory again. Cache helps with reusing small *tiles* of data inside a kernel. It cannot hold the model.

---

## 04. Memory bandwidth in inference

If generating a token requires reading the weights once, bandwidth sets a speed limit:

```
Transfer time ≈ Data / BW_effective

Tokens per second (batch of 1)  <=  BW / bytes read per token
```

`BW_effective` is what your access pattern actually achieves, which is lower than the datasheet peak. Using the peak gives a ceiling, never a forecast.

For Llama 2 7B `Q4_0`, about 3.75 GB is read per token (the file minus the input embedding table, from which only one row is needed):

| GPU | Peak bandwidth (**REPORTED**) | Ceiling, tok/s (**CALCULATED**) | Measured, tok/s (**MEASURED**) | Share of ceiling |
|---|---|---|---|---|
| RTX 3090 Ti | 1,008 GB/s | 269 | 171 | 64% |
| RTX 4090 | 1,008 GB/s | 269 | 186 | 69% |
| RTX 5090 | 1,792 GB/s | 478 | 290 | 61% |
| H100 80GB | 3,350 GB/s | 893 | 268 | 30% |

Conditions: [llama.cpp CUDA scoreboard](https://github.com/ggml-org/llama.cpp/discussions/15013), `llama-bench -ngl 99`, flash attention off, one sequence, 512-token prompt, 128 generated tokens. Community submissions with differing llama.cpp commits (3090 Ti `9c35706`, 4090 `2241453`, 5090 `8cf6b42`, H100 `5143fa8`), drivers and boards. The KV cache precision is not stated; I assume llama.cpp's FP16 default. Specifications: [NVIDIA Ada whitepaper](https://images.nvidia.com/aem-dam/Solutions/geforce/ada/nvidia-ada-gpu-architecture.pdf), [Tom's Hardware for the 5090](https://www.tomshardware.com/pc-components/gpus/nvidia-geforce-rtx-5090-versus-rtx-4090-how-does-the-new-halo-gpu-compare-with-its-predecessor) (secondary source), [NVIDIA H100](https://www.nvidia.com/en-us/data-center/h100/) (I assume the SXM variant).

The H100 row is the interesting one. It has by far the most bandwidth and uses the least of it. Software tuned for consumer cards, per-token overheads that bandwidth cannot shrink, or a model too small to exercise the chip are all possible explanations (**HYPOTHESIS**). The scoreboard does not let us separate them (**UNRESOLVED**).

### A natural experiment

The RTX 3090 Ti and RTX 4090 have the **same** memory bandwidth, but the 4090 has about **2.07×** the peak arithmetic rate.

| | 3090 Ti | 4090 | Ratio |
|---|---|---|---|
| Prompt processing, tok/s | 6,567 | 11,993 | **1.83×** |
| Generation, tok/s | 171 | 186 | **1.09×** |

Prompt processing followed the arithmetic. Generation followed the memory. (**MEASURED**, same conditions as above. This is not a perfectly controlled test: the 4090 also has 12 times the L2 cache, different clocks, and the runs used different commits.)

Power limits on a single card point the same way. In the same thread, raising an RTX 5090 from 400 W to 600 W improved prompt processing by 16% and generation by 1%. On an RTX 3090, going from 250 W to 390 W gave 29% and 10% (**MEASURED**, build `9c35706`).

### The KV cache joins the traffic

[Publication 03](#) covered the KV cache. In hardware terms, it is more data that each new token must read:

```
KV bytes per token of context = 2 x layers x kv_heads x head_dim x bytes_per_value
```

For Llama 2 7B at FP16 that is 2 × 32 × 32 × 128 × 2 = **524,288 bytes**. At 4,096 tokens of context the cache is about 2.15 GB, adding 57% on top of the 3.75 GB of weights read per step. (**CALCULATED**; [config](https://huggingface.co/jasonweber99/Llama-2-7B-1gb-shards/blob/main/config.json) taken from a re-upload of the model.)

So generation should slow as context grows. On the DGX Spark, with Qwen2.5-Coder-7B (`Q8_0`):

| Tokens already in context | Prompt processing, tok/s | Generation, tok/s |
|---|---|---|
| 0 | 2,250 | 29.4 |
| 4,096 | 2,100 | 28.6 |
| 8,192 | 2,008 | 27.4 |
| 16,384 | 1,779 | 25.7 |
| 32,768 | 1,471 | 22.5 |

**MEASURED:** [DGX Spark results](https://github.com/ggml-org/llama.cpp/blob/master/benches/dgx-spark/dgx-spark.md), build `11fb327bf`, `llama-bench -fa 1 -d … -p 2048 -n 32 -ub 2048`. Spark has 128 GB of unified LPDDR5x at 273 GB/s ([NVIDIA](https://docs.nvidia.com/dgx/dgx-spark/hardware.html), **REPORTED**).

This model uses grouped-query attention ([Publication 04](#)): only 4 key/value heads for 28 query heads, so each token of context costs 57,344 bytes. At 32,768 tokens that is 1.88 GB. Adding it to the 7.52 GB weight read predicts generation at 80% of its empty-context speed. The measurement was 76%. A one-line estimate gets close, and the remainder is everything the estimate leaves out.

Check it on your own system: run the same benchmark at several context depths. A generation rate that falls roughly in line with total bytes read is the signature of a bandwidth limit.

---

## 05. Kernels: the same math, different speed

A model is a graph of operations. Each operation is executed by one or more kernels.

![Kernel execution](p07-fig4-kernel-execution.png)
*Figure 4. The CPU launches kernels; the GPU executes them, moving data through the hierarchy each time.*

Two kernels can compute an identical result and differ widely in speed:

- **Access pattern.** Reading neighbouring addresses lets the hardware move data in efficient chunks. Scattered reads waste bandwidth.
- **Tiling.** A good matrix-multiply loads a small tile into fast memory and reuses it many times before fetching the next. That raises the effective arithmetic intensity.
- **Data type and units.** A kernel that uses Tensor Cores has a very different ceiling from one that uses general-purpose arithmetic.
- **Shape.** A kernel tuned for large matrix-by-matrix work may do poorly on the matrix-by-vector shape of single-token generation.
- **Launch overhead.** Starting a kernel costs time on both CPU and GPU. For many tiny kernels, the starting can matter as much as the work ([PyTorch](https://pytorch.org/?p=837), **VERIFIED**).

Engines therefore ship several implementations and choose between them. llama.cpp's CUDA backend, for example, has switches that force one quantized matrix-multiply path or another ([scoreboard thread](https://github.com/ggml-org/llama.cpp/discussions/15013)).

This is why **software version is part of the hardware result**. In the same community thread, an RTX 5090 generated 240 tok/s on one build and 290 on another (**MEASURED**). The systems also differed, so the cause is **UNRESOLVED**. The llama.cpp project also records a generation speed-up on DGX Spark from changing only how the *CPU* waits for the GPU ([PR #16585](https://github.com/ggml-org/llama.cpp/pull/16585)). And an RTX 3060 under WSL2 went from 67 to 76 tok/s after closing other GPU applications on the host ([scoreboard thread](https://github.com/ggml-org/llama.cpp/discussions/15013), **MEASURED**).

**How to recognise it:** a timeline profiler (Nsight Systems, the PyTorch profiler) shows gaps between kernels. A kernel profiler (Nsight Compute) shows what limits an individual kernel.

> **Important.** Kernel time is not request latency. A request also includes queueing, tokenization, scheduling, sampling, CPU work and networking.

---

## 06. Kernel fusion

Consider `y = relu(a * b + c)`. Run naively, it is three kernels:

```
kernel 1:  read a, read b    -> write t1
kernel 2:  read t1, read c   -> write t2
kernel 3:  read t2           -> write y
```

Fused, it is one:

```
kernel:    read a, b, c  ->  compute relu(a*b + c)  ->  write y
```

![Kernel fusion](p07-fig5-kernel-fusion.png)
*Figure 5. Fusion keeps intermediate values in registers instead of writing them to memory and reading them back.*

Tensor reads and writes drop from 8 to 4, and launches from 3 to 1 ([PyTorch](https://pytorch.org/?p=84545), [Red Hat](https://developers.redhat.com/articles/2026/07/24/why-is-pytorch-compile-so-fast), **VERIFIED**). The arithmetic is unchanged. In roofline terms, the same operations now need fewer bytes, so intensity goes up.

FlashAttention ([Publication 05](#)) applies the same idea to attention: it never writes the full score matrix to device memory.

**Fusion is not automatically a win.** Here is llama.cpp with its fused attention path off and on:

| GPU | Prompt length | Off, tok/s | On, tok/s | Change |
|---|---|---|---|---|
| RTX 4090 | 512 | 11,993 | 14,771 | +23% |
| RTX 3050 | 2,048 | 932 | 1,179 | +27% |
| CMP 170HX | 32,768 | 1,015 | 1,482 | +46% |
| A10G | 512 | 2,354 ± 131 | 2,190 ± 49 | −7% |
| GTX 1050 | 512 | 207 | 196 | −5% |

**MEASURED:** [llama.cpp CUDA scoreboard](https://github.com/ggml-org/llama.cpp/discussions/15013), Llama 2 7B `Q4_0`, one sequence. Compare *across* each row only. Rows come from different submitters and builds.

On the 4090, generation moved by about 1% (186 → 189). Fusing attention does not shrink the weights that generation must read.

The trade-offs: a fused kernel needs more registers per thread (which can reduce how many warps fit), is harder to write and debug, may be specific to certain shapes or hardware, and a compiler may spend noticeable time generating it. If the bottleneck is elsewhere, fusion changes little.

**How to recognise the opportunity:** a profile showing long runs of short, element-wise kernels, each reading what the previous one just wrote.

---

## 07. Occupancy, utilization and throughput

These three are often used as if they meant the same thing. They do not.

| Metric | What it actually measures | What it does **not** tell you |
|---|---|---|
| GPU utilization (`nvidia-smi`) | Share of time at least one kernel was running | How much of the chip that kernel used |
| Memory utilization (`nvidia-smi`) | Share of time device memory was being read or written | VRAM capacity used, or share of peak bandwidth |
| SM active (DCGM) | Share of time an SM had at least one warp active | Whether arithmetic units were busy |
| SM occupancy (DCGM) | Resident warps relative to the maximum | Whether those warps were computing or waiting |
| Tensor pipe active (DCGM) | Activity of the Tensor Core pipeline | Whether the result is useful to users |
| DRAM active (DCGM) | Share of cycles data moved to or from device memory | Whether that movement was necessary |
| Throughput | Tokens per second, requests per second | Which resource limits it |

**VERIFIED:** [NVML utilization definitions](https://docs.nvidia.com/deploy/nvml-api/structnvmlUtilization__t.html), [DCGM profiling metrics](https://docs.nvidia.com/datacenter/dcgm/latest/learn/modules/profiling.html).

> **Warning: 98% GPU utilization does not mean 98% efficiency.** One small kernel running continuously on a fraction of the chip can report near 100%. So can a kernel whose threads spend most of their time waiting for memory.

Higher occupancy is not always better either. It helps hide memory latency, but past that point more resident warps mean fewer registers each, and values can spill to slower memory ([NVIDIA](https://docs.nvidia.com/gameworks/content/developertools/desktop/analysis/report/cudaexperiments/kernellevel/achievedoccupancy.htm), [NVIDIA developer blog](https://developer.nvidia.com/blog/cuda-pro-tip-occupancy-api-simplifies-launch-configuration), **VERIFIED**).

**The measure that matters is useful output per unit of time or money, at a latency your users accept.** Hardware counters explain it. They do not replace it.

---

## 08. Prefill vs decode, seen from the hardware

[Publication 02](#) explained why a model pauses before it starts speaking. Now we can say why the two phases behave like different workloads.

![Prefill vs decode](p07-fig6-prefill-decode.png)
*Figure 6. Prefill reuses each weight across many prompt tokens. Single-request decode reads the weights again for every token.*

| | Prefill | Decode (one request) |
|---|---|---|
| Tokens per forward pass | Many | One |
| Reuse of each weight read | High | Minimal |
| Typical limit | Compute | Memory bandwidth |
| User-visible metric | Time to first token (TTFT) | Time per output token |

"Typical" is deliberate. A very short prompt behaves more like decode, and a large decode batch behaves more like prefill. The [vLLM documentation](https://docs.vllm.ai/en/stable/configuration/optimization) uses the same shorthand: prefill is compute-bound, decode memory-bound.

### Batching changes decode's arithmetic

With 32 requests decoding together, each weight can be read once and used 32 times. On DGX Spark with Qwen2.5-Coder-7B `Q8_0`:

| Concurrent sequences | Total tok/s | Per request tok/s |
|---|---|---|
| 1 | 29.1 | 29.1 |
| 2 | 54.0 | 27.0 |
| 4 | 104 | 26.0 |
| 8 | 194 | 24.3 |
| 16 | 332 | 20.7 |
| 32 | 589 | 18.4 |

**MEASURED:** [DGX Spark results](https://github.com/ggml-org/llama.cpp/blob/master/benches/dgx-spark/dgx-spark.md), `llama-batched-bench -fa 1`, `-ub 2048`, 512-token prompts, 32 generated tokens.

Total throughput rose about 20× while each user lost about 37% of their speed. If the weights had been re-read for every token, 589 tok/s would need about 4.4 TB/s, sixteen times what the machine has. They are shared (**CALCULATED**).

In the idealised weights-only model, the RTX 4090 example from section 02 would need a batch of about 23 to reach its FP32 ridge point and about 186 to reach the 8-bit one. Real systems also move activations and KV data that grow with the batch, so treat these as illustrations of direction, not targets.

Prefill does not get the same free ride. In the same benchmark, finishing the prompts took 0.21 s for one request and 7.0 s for 32: about 33 times longer for 32 times the tokens. The prompt work was already large enough to keep the hardware busy, so more of it simply queued.

This is the tension serving systems manage. vLLM splits long prompts into chunks and mixes them with ongoing decodes. Its documentation says a smaller token budget per step favours inter-token latency and a larger one favours time to first token and throughput (**VERIFIED**). That scheduling problem is the subject of Publication 08.

---

## 09. Putting it together: analysing a real system

### Back to the opening puzzle

Same machine (DGX Spark), same build (`11fb327bf`), generation of 32 tokens from an empty context:

| Model | Type | File size | Parameters: total / active | Prefill tok/s | Decode tok/s |
|---|---|---|---|---|---|
| Qwen2.5-Coder-7B `Q8_0` | Dense | 7.54 GiB | 7.6 B / 7.6 B | 2,250 | 29.4 |
| Qwen3-Coder-30B-A3B `Q8_0` | Mixture of experts | 30.25 GiB | 30.5 B / 3.3 B | 2,987 | 61.1 |
| gpt-oss-20b `MXFP4` | Mixture of experts | 11.27 GiB | 20.9 B / ~3.6 B | 4,506 | 83.4 |

**MEASURED:** [DGX Spark results](https://github.com/ggml-org/llama.cpp/blob/master/benches/dgx-spark/dgx-spark.md), `llama-bench -fa 1 -p 2048 -n 32 -ub 2048`. Active parameter counts are **REPORTED** by [Qwen](https://huggingface.co/Qwen/Qwen3-Coder-30B-A3B-Instruct) and [NVIDIA's gpt-oss card](https://docs.api.nvidia.com/nim/reference/openai-gpt-oss-20b), which also gives a rounder "about 4 B" elsewhere on the same page.

A mixture-of-experts (MoE) model holds many "expert" sub-networks and uses only a few for each token. The large file occupies *capacity*; only the active part consumes *bandwidth*.

| Model | Read per token (**CALCULATED**) | Ceiling at 273 GB/s | Measured | Share |
|---|---|---|---|---|
| Qwen2.5-Coder-7B | 7.5 GB | 36 tok/s | 29.4 | 81% |
| Qwen3-Coder-30B-A3B | 3.5 GB | 78 tok/s | 61.1 | 79% |
| gpt-oss-20b | 2.1 GB | 131 tok/s | 83.4 | 64% |

The MoE estimates assume the average bytes per parameter applies to the active ones. The bytes predict the 30B model to be about 2.1× faster than the 7B, and it measured 2.07×.

> **Limits of this comparison.** These are different models with different training and quality. This says nothing about which gives better answers. The MoE advantage shown here is for one request: in a large batch, different tokens choose different experts, so more of the model is read in each step.

### What to record

A benchmark number without its conditions is a rumour. Record: GPU and power limit; model, total and active parameters; weight quantization; engine and exact version; prompt and context length; batch size and concurrency; KV cache precision and attention type; prefill throughput; decode throughput; peak VRAM; and anything else running on the machine.

### What to measure

```
TTFT                  = queueing + prefill + first token (plus transport)
End-to-end latency    ≈ TTFT + (output tokens - 1) x time per output token
Cost per M tokens     = (price per GPU-hour / (tokens per second x 3600)) x 1,000,000
```

Two worked examples from the Spark data:

- **Latency.** One request, 32 output tokens. With a 512-token prompt: 0.21 s prefill + 1.10 s decode = 1.31 s. With a 4,096-token prompt: 1.83 s + 1.13 s = 2.96 s, of which prefill is 62%. A faster decode kernel would help the second request much less than the first.
- **Cost.** At an *assumed, illustrative* $1 per GPU-hour, 29.1 tok/s costs about $9.55 per million output tokens and 589 tok/s about $0.47. This counts decode time only, assumes the batch stays full, and is not a market price. [Publication 01](#) covers the economics.

### A diagnosis table

| What you see | Likely limit | Test it | Possible lever |
|---|---|---|---|
| Decode near `BW / bytes per token` | Memory bandwidth | Try a smaller quantization or more bandwidth | Quantization, batching, speculative decoding |
| Decode slows as context grows | KV cache traffic | Sweep context depth | GQA/MQA models, lower-precision KV |
| Prefill tracks compute or power limit | Compute | Change power limit | Faster units, better matrix kernels, fused attention |
| Gaps between kernels on the timeline | Launch or CPU overhead | Timeline profiler | Fusion, compilation, better host scheduling |
| High utilization, low tokens/s | Poor use inside kernels | DCGM and Nsight Compute | Different kernel path, larger batches |
| Throughput fine, TTFT bad | Queueing or prompt backlog | Break down latency per request | Chunked prefill, scheduler limits, prefix caching |
| Out of memory or preemptions | Capacity | Watch KV cache usage | Shorter context, fewer sequences, quantization |

The table gives suspects, not verdicts. Change one thing, measure, and see whether the number moves the way your explanation says it should.

---

## Conclusion

A GPU does do math. But it can only do math on data that has arrived.

- **Capacity** decides whether a model fits.
- **Bandwidth** often decides how fast a single request generates.
- **Compute** often decides how fast a prompt is read.
- **Kernels** decide how close you get to either limit.
- **Batching** changes which limit you hit.

So, why can two models doing similar computation run at very different speeds? Because the computation is only part of the bill. The rest is bytes moved, how often each byte is reused, how the work is cut into kernels, and how the software schedules it. Find out which of these you are paying for before you try to optimize.

We have seen that batching lets many requests share one read of the weights. But real requests arrive at different times, have different lengths and finish whenever they like, and each one needs KV cache memory that grows unpredictably. How do you keep a GPU full under those conditions without wasting its memory?

**Next: Publication 08, Continuous Batching and PagedAttention.**
