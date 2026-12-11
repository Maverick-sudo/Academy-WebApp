# Continuous Batching and PagedAttention: How Inference Servers Handle Multiple Users Efficiently

*Understanding request scheduling, KV-cache allocation and the engineering behind scalable LLM inference.*

**AI, LLMs & Neural Networks: Transformers and Inference · Publication 08 of 10**

> **Evidence labels used in this article.**
> **VERIFIED**: confirmed against a primary source (paper, official documentation, code behaviour described by maintainers).
> **MEASURED**: observed on real hardware. Where the measurement was made by someone else, this is stated.
> **CALCULATED**: derived arithmetically from stated inputs. The inputs are given, so you can redo it.
> **REPORTED**: a result published by the authors of a paper or product. Not independently reproduced here, and only valid under the experimental conditions stated.
> **HYPOTHESIS**: a reasoned expectation, not confirmed.
> **UNKNOWN / UNRESOLVED**: the evidence does not settle it, or sources disagree.
>
> This article contains **no measurements made by the author**. Every number is either CALCULATED from stated inputs, REPORTED by a source, or MEASURED by a third party and cited. Toy examples are labelled as toys.

---

## 01. The Problem: Serving More Than One User

Publications 01 to 07 mostly followed one request through one model: tokenise, prefill, decode one token at a time, with a KV cache (Publication 03) so earlier work is not repeated. Publication 07 showed that decode is usually limited by how fast the GPU can read weights and KV data from memory, not by arithmetic.

A real service has many users at once. Their requests arrive at random times, with prompts of very different lengths, and each wants a different number of output tokens. Two facts from earlier publications create the problem:

1. **Decode on one request leaves the GPU underused.** Each decode step reads all the model weights to produce one token for one user. If several requests share that read, the cost per token falls. (Publication 07 showed this with a measured batching table, repeated in Section 08 of this article.)
2. **Every active request owns a KV cache that grows.** Memory for those caches is finite, and the size of each one is unknown until the request finishes, because nobody knows in advance how many tokens the model will produce.

So a serving engine must solve two linked problems:

| Problem | Question it answers | Mechanism in this article |
|---|---|---|
| **Scheduling** | Which requests run in the next step, and when may a new one join? | Continuous (iteration-level) batching |
| **Memory allocation** | Where does each request's growing KV cache live? | Block-based (paged) KV allocation, e.g. PagedAttention |

> **Important.** These are different problems with different solutions. Continuous batching decides *when* requests run. PagedAttention decides *where their KV data is stored*. They work well together, but neither implies the other. Keeping them apart is the main discipline of this article.

For each concept we ask five questions: what problem it solves, how it works, why it matters, what its limits are, and how you could observe it.

---

## 02. Traditional Batching and Why It Wastes Capacity

### Static (request-level) batching

The simplest way to serve several users is to collect a group of requests, run them together until **every** request in the group has finished, then start the next group. This is *static* or *request-level* batching.

It has three costs:

- **Waiting for the slowest.** If one request in the group wants 500 tokens and another wants 20, the short one is finished after 20 steps, but its slot stays occupied (padded or idle) until the long one is done. The batch is only as fast as its longest member.
- **Padding.** Batched tensors need a rectangular shape. Prompts of different lengths are padded to the longest, and the padded positions cost compute and memory without producing useful output.
- **Late arrivals wait.** A request that arrives one step after a batch started cannot join. It waits for the whole batch to end, even if half the slots are already empty.

### A toy example

CALCULATED, using toy numbers (not a measurement). Four requests need 4, 8, 2 and 6 output tokens (A, B, C, D). The server has 2 slots. Prefill cost is ignored to keep the idea visible.

- **Static:** batch {A, B} runs for max(4, 8) = 8 steps. Then batch {C, D} runs for max(2, 6) = 6 steps. Total: **14 steps**. Useful slot-steps: 20 of 28 available (about 71%).
- **Continuous:** A finishes at step 4, and C takes its slot immediately. C finishes at step 6, and D takes the slot. B finishes at step 8. Total: **12 steps**. Useful slot-steps: 20 of 24 (about 83%).

![Static versus continuous batching on the same toy workload](p08-fig1-batching-comparison.png)

*Figure 1. Same four requests, same two slots. Static batching waits for the whole batch; continuous batching refills a freed slot at the next iteration. CALCULATED toy example; real gains depend on the length distribution and on prefill costs.*

> **Warning.** Do not extrapolate the 14 versus 12 steps. The size of the gain depends on how widely output lengths vary. If all requests had the same length, static and continuous batching would behave identically in this toy.

**What it explains:** why a single long answer can delay a whole group of short ones.
**How to recognise it:** short requests show latency close to the longest request in their batch, and GPU utilisation drops toward the end of each batch.

---

## 03. Continuous Batching: Scheduling at the Iteration Level

### The idea

**VERIFIED** (Orca, OSDI 2022; Yu et al.): instead of scheduling whole requests, schedule one **iteration** at a time. An iteration is a single forward pass of the model, which produces one new token for each running request (or processes a prompt, for a request that is starting). After every iteration, the scheduler may:

- **Complete** any request that has finished (it produced an end-of-sequence token or reached its token limit) and return its result immediately.
- **Admit** waiting requests into the freed capacity.

This is called **iteration-level scheduling**, and it is what most people mean by *continuous batching* (also called *in-flight batching* in some engines). The batch composition changes from one iteration to the next.

### A subtlety Orca addressed: selective batching

Requests in the same iteration are at different positions. One may be processing a 3,000-token prompt while another generates its 40th token, so their tensors do not have the same shape. **VERIFIED** (Orca): the system handles this with *selective batching*. Operations that treat each token independently (such as the linear layers) can be applied to all tokens flattened together. The attention operation, which depends on each request's own history, is run per request rather than as one rectangular batch. You do not need the details to understand the scheduling idea, but it explains why continuous batching is not just "static batching with smaller batches".

### Prefill and decode share the loop

A new request needs a **prefill** (process the whole prompt, producing its first token) before it can **decode**. Prefill is compute-heavy and can be long. Decode is light per step but memory-bound. If a long prefill enters the loop, every running request waits for that step to complete, so you see a latency spike for them.

Engines handle this with policy choices, and these differ between engines and versions:

- **Prefill-prioritising**: run waiting prompts as soon as possible. Good for time to first token, can stall ongoing generations.
- **Decode-prioritising**: keep running requests moving, admit prompts when there is room.
- **Chunked prefill** (**VERIFIED**: SARATHI, Sarathi-Serve, and DeepSpeed-FastGen's Dynamic SplitFuse describe variants): split a long prompt into chunks and combine each chunk with ongoing decodes under a per-step token budget. This reduces stalls but spreads one prompt's prefill across several iterations, which can delay *that* prompt's first token.

**VERIFIED** (vLLM V1 documentation and blog): the V1 scheduler no longer treats prefill and decode as separate phases. It tracks, for each request, how many tokens it still needs to process, and fills a per-step token budget (`max_num_batched_tokens`). Chunked prefill is on by default there, and decode requests are scheduled first, with prompt chunks filling remaining budget. This is one engine's current design; other engines and older vLLM versions differ.

![Illustrative continuous batching timeline](p08-fig2-continuous-batching-timeline.png)

*Figure 2. Illustrative lifecycle. A and B start together. C joins at iteration 3 and D at iteration 5 (when A finishes), without waiting for B. P = prefill iteration, D = decode iterations. This shows the principle only: it is not a universal scheduler, and real engines may chunk prefill or mix prefill and decode inside one step.*

### Scheduling policies

Which waiting request gets admitted first is a policy, not a law. First-come-first-served is the common default. Alternatives (priority classes, shortest-first, longest-prefix-match-first as in SGLang) trade fairness against efficiency. Section 09 returns to this.

### Reported results, with their conditions

**REPORTED** (Orca paper): up to **36.9×** higher throughput than FasterTransformer at the same latency, for a GPT-3 175B model on 16 GPUs, using a synthetic workload (with no early end-of-sequence, as I understand the setup) and a normalised latency of 190 ms. This is the paper's best case under its own workload. It should not be read as "continuous batching makes serving 37× faster": FasterTransformer was the baseline, the workload was designed for the comparison, and the setup is a very large model.

> **Important.** Continuous batching is a **scheduling** technique. It says nothing about how KV memory is allocated. An engine can do continuous batching with contiguous max-length KV reservations (that is what limits it, see Section 05), and an engine can allocate KV in pages while still scheduling in static batches. The two are independent design choices.

**Limits:** more complexity in the scheduler; added per-iteration overhead; interference between prefill and decode; dependence on having enough KV memory to admit new requests.
**How to observe:** watch the number of running versus waiting requests over time. In a continuously batched engine, the running count rises and falls smoothly rather than in plateaus aligned to batch boundaries.

---

## 04. The KV Cache and Concurrent Requests

Publication 03 explained that, for every token already processed, each layer stores a key vector and a value vector so later tokens do not recompute them. Publication 07 used the per-token size in its memory-bandwidth argument. Here we need it for capacity planning.

### KV memory estimate

```
bytes_per_token = 2 × L × H_kv × D × b

KV_request(T)   = bytes_per_token × T
```

| Symbol | Meaning |
|---|---|
| `2` | one key vector and one value vector |
| `L` | number of transformer layers |
| `H_kv` | number of key/value heads (fewer than query heads in grouped-query attention) |
| `D` | dimension per head |
| `b` | bytes per stored element (2 for FP16/BF16, 1 for FP8/INT8 KV cache, and so on) |
| `T` | number of tokens currently held for that request (prompt plus generated so far) |

CALCULATED examples:

| Model (config as stated) | Bytes per token | 4,096 tokens |
|---|---|---|
| Llama-2-7B style (L=32, H_kv=32, D=128, FP16) | 524,288 B (0.5 MiB) | 2.0 GiB |
| Qwen2.5-7B family (L=28, H_kv=4, D=128, FP16) | 57,344 B (56 KiB) | 224 MiB |

The Qwen2.5-7B configuration values are taken from the published model config; check the exact variant you deploy. The factor of about 9× between the two rows is almost entirely due to grouped-query attention (4 KV heads versus 32), which is why KV size depends on **architecture**, not just parameter count.

### Aggregate demand

With several active requests, the total is the sum:

```
KV_total = Σ over active requests i of ( bytes_per_token × T_i )
```

CALCULATED example (Qwen2.5-7B family, 57,344 B/token): three requests currently holding 500, 1,800 and 4,000 tokens hold 6,300 tokens in total, so `6,300 × 57,344 B ≈ 344.5 MiB`. Note that the sum changes at every iteration: each active request adds one token per step, and finished requests release theirs.

![KV growth for two requests](p08-fig3-kv-growth.png)

*Figure 3. Illustrative KV growth. Each active request grows by one token per iteration. The aggregate is the sum, and drops when a request completes and its blocks are reclaimed. Token counts are illustrative.*

### Caveats

The formula above is a **baseline estimate**, not a guarantee of what an engine allocates:

- **Precision:** a quantised KV cache (e.g. 8-bit) halves `b` relative to FP16.
- **Attention variants:** sliding-window attention caps how many tokens per layer need to be kept. Hybrid models (some layers with full attention, some with state-space or local layers) store far less than the formula suggests for those layers. The formula assumes every layer stores every token.
- **Shared prefixes:** if several requests begin with the same prompt text (a system prompt, say), an engine with prefix caching may store that part once.
- **Rounding and overhead:** block allocation rounds up (Section 05), and engines keep metadata and reserve working memory.

**Concurrency is not batch size.** *Concurrency* is how many requests are in the system (running plus waiting). *Batch size* is how many sequences are processed in one iteration. Concurrency can be far higher than the batch, because requests can wait in a queue or be preempted.

**What limits concurrency?** Roughly, the number of tokens that fit in the KV budget:

```
KV_budget ≈ (GPU memory × utilisation target) − weights − working memory
max tokens in cache ≈ KV_budget / bytes_per_token
```

Divide that by the typical tokens per request and you get a rough upper bound on the number of simultaneously active requests. This is a planning estimate, not a prediction: the exact budget depends on the engine.

---

## 05. The Memory Allocation Problem

### Contiguous allocation

A straightforward way to store a request's KV cache is one **contiguous** region sized for the **maximum** sequence length. It is simple, and the attention kernel can assume the data are laid out in order. But the final length is unknown in advance, so the server must reserve for the worst case.

### Three kinds of waste

**VERIFIED** (the PagedAttention/vLLM paper, Kwon et al., SOSP 2023) describes three sources:

1. **Reservation:** space set aside for tokens that have not been generated yet. It cannot be used by anyone else during that time.
2. **Internal fragmentation:** reserved space the request will never use, because it finishes earlier than the maximum length.
3. **External fragmentation:** free memory that is split into pieces too small or too scattered to satisfy a new contiguous request, even though the total free amount would be enough.

The three are different. A KV cache that is *mostly used* is not fragmented. A cache that is mostly empty is not necessarily fragmented either: it might be reserved capacity that will fill in later.

### A worked example

CALCULATED. Suppose each request reserves 2,048 token positions and one request currently holds 300 tokens. Then 1,748 positions (85.4%) are reserved but unused right now. Some of that will become used if the request grows; the rest is internal fragmentation if it stops early. The *current* waste is high either way, and no other request can use it.

**REPORTED** (the paper, OPT-13B): the model stores roughly 800 KB of KV data per token, so a request with a 2,048-token maximum needs about 1.6 GB. CALCULATED check: `2 × 5120 × 40 × 2 B = 819,200 B` per token, which equals 800 KiB, and `819,200 × 2,048 ≈ 1.56 GiB` (1.68 GB in decimal units). So the paper's "800 KB" and "1.6 GB" are consistent if read as binary units, rounded.

![Contiguous reservation versus block-based allocation](p08-fig4-fragmentation.png)

*Figure 4. Top: contiguous reservations leave reserved-but-unused space (internal fragmentation) and free space split into unusable pieces (external fragmentation). Bottom: block-based allocation lets any free block serve any request. Toy scale.*

> **Important.** "Not all engines are equal." A contiguous max-length reservation is an *illustration of the problem* described in the paper's analysis of earlier systems. It does not mean every non-paged engine wastes memory this way, and it does not tell you how much a particular engine wastes today.

**How to observe:** compare the KV memory *reserved* against the tokens *actually resident*. If an engine exposes only a KV-usage percentage, remember that it measures allocation, not necessarily useful content.

---

## 06. PagedAttention: Block-Based KV Allocation

### The idea

**VERIFIED** (Kwon et al.): borrow the idea of paging from operating systems, but not the whole OS machinery. Split every request's KV cache into small, fixed-size **blocks** (in vLLM, 16 tokens by default). Blocks are allocated **on demand** as the request grows, from a shared pool, and they need **not** be adjacent in GPU memory.

Three structures make it work:

| Structure | Meaning |
|---|---|
| **Logical blocks** | The request's KV cache as it sees it: block 0 holds tokens 0..B-1, block 1 holds the next B, and so on. Always in order. |
| **Block table** | A per-request map from each logical block to a **physical block** number, plus how many slots in that block are filled. |
| **Physical blocks** | The actual fixed-size chunks in the GPU's KV memory pool, shared among all requests. |

![PagedAttention mapping](p08-fig5-pagedattention-mapping.png)

*Figure 5. Nine tokens with block size 4 occupy three logical blocks. The block table maps them to physical blocks 1, 3 and 7, which are not adjacent. The last block is only partly filled.*

### The attention kernel

The block table makes the data non-contiguous, so the attention kernel is changed to read keys and values block by block using the table. **The attention mathematics are unchanged.** Written blockwise:

```
For query q, and blocks j = 1..⌈T/B⌉ with keys K_j and values V_j:

  scores_j = q · K_jᵀ / √D
  weights  = softmax over ALL scores (across all blocks)
  output   = Σ_j  weights_j · V_j
```

This is the same softmax attention, evaluated in pieces. PagedAttention is a **memory-management design plus a kernel implementation** that makes this possible. It is not a new kind of attention and does not change the model's outputs.

### Allocation arithmetic

```
Allocated blocks   = ceil(tokens / tokens_per_block)
Allocated capacity = Allocated blocks × tokens_per_block
Unused slots       = Allocated capacity − tokens
```

CALCULATED:

| Tokens | Block size | Blocks | Capacity | Unused |
|---|---|---|---|---|
| 1 | 16 | 1 | 16 | 15 |
| 16 | 16 | 1 | 16 | 0 |
| 17 | 16 | 2 | 32 | 15 |
| 300 | 16 | 19 | 304 | 4 |
| 300 | 256 | 2 | 512 | 212 |

The last row shows why block size matters: large blocks bring back much of the waste. With on-demand allocation, unused slots per sequence are at most `block_size − 1`, which is the bound that makes paging attractive. This bound holds for the conceptual allocator described here; engines add their own metadata and policies.

### Reclamation, preemption and sharing

- **Reclamation:** when a request finishes, its blocks return to the pool at once. Nothing needs to be compacted, because blocks are interchangeable.
- **Running out of blocks:** if the pool is exhausted, the scheduler must preempt some request. **VERIFIED** (paper): vLLM evicts at the granularity of a whole sequence (all of its blocks, since all of them are needed to produce the next token) and treats the sequences of one request as a group. It describes two recovery methods: **swapping** blocks to CPU memory, or **recomputation** (drop the KV data and recompute it later). **VERIFIED** (vLLM V1 documentation): recomputation is the default preemption mode in V1.
- **Sharing and copy-on-write:** blocks can be referenced by several sequences, with a reference count. For parallel sampling, beam search or a shared prompt prefix, the sequences point to the same physical blocks until one needs to write to a shared block, at which point a copy is made. **VERIFIED** (vLLM docs): automatic prefix caching hashes the tokens of a block together with its prefix to find reusable blocks, and evicts unreferenced blocks with an LRU policy; it is enabled by default in V1.

### Reported results and costs

**REPORTED** (vLLM paper): **2× to 4×** higher throughput than FasterTransformer and Orca-based baselines at similar latency. The paper's Orca baselines were the authors' own re-implementations, and the paper notes smaller gains in some settings, for example when the model is large and the workload compute-bound. Treat it as evidence that memory management matters under the paper's conditions, not as a general speed-up factor.

**REPORTED** (paper): the paged attention kernel itself is **20–26% slower** than an unpaged kernel, as the table lookup and non-contiguous access add overhead. The paper argues this is more than offset at the system level, because more requests fit in memory.

> **Warning.** "PagedAttention eliminates fragmentation" is too strong. It removes external fragmentation and bounds internal waste to under one block per sequence. It adds kernel overhead and bookkeeping, and it does nothing about the *total* size of the KV data. A KV cache that is simply too large for the GPU stays too large.

> **Important.** PagedAttention is *not* continuous batching, and continuous batching is *not* PagedAttention. Paged allocation makes it cheap to admit and finish requests at every iteration, which is why they combine well (Section 07).

**Note on documentation.** The vLLM "Paged Attention" design page is marked by the maintainers as historical and no longer describes the current code. The concept and the paper stand, but details of the present kernel and scheduler live elsewhere.

---

## 07. How They Work Together

An illustrative sequence, using Figure 2. This is a teaching sequence, not the scheduler of any particular engine.

1. **Arrival.** Requests A and B arrive. The scheduler checks the KV manager: are there enough free blocks for each prompt (and a little room to grow)? If yes, admit both.
2. **Iteration 0.** Both prompts are processed (prefill). The KV manager allocates `ceil(prompt_tokens / block_size)` blocks to each. Each request produces its first token.
3. **Iterations 1 onward.** Each running request gets one new token per iteration. When a request's last block fills, the KV manager allocates one more block.
4. **Iteration 3.** Request C arrives. Blocks are available, so C is admitted into the running set *without waiting* for A or B.
5. **A finishes.** Its blocks go back to the pool in the same iteration. Request D, waiting in the queue, is admitted as soon as blocks are free.
6. **Pressure.** If the pool runs low, the scheduler holds back new requests (queueing) or preempts a running request (swap or recompute), according to its policy.

![Multi-user serving architecture](p08-fig6-serving-architecture.png)

*Figure 6. Simplified multi-user server: requests enter a queue; the scheduler asks the KV-cache manager whether blocks are available before admitting; the batch runs a model iteration; finished requests release their blocks. Concepts, not any one engine's code.*

The dependency is the important point: **admission control depends on KV availability**. In practice the number of requests you can serve at once is often set by KV capacity, not by arithmetic throughput. This ties back to Publication 07: batching helps because weights are read once per step for many users, but only as many users as the KV memory can hold can share that read.

---

## 08. Practical Serving: Engines, Settings and Metrics

### Which engines do what

This is a snapshot of documented behaviour, not a ranking. Engine behaviour changes between releases, so check the documentation for the version you run.

| Engine | Scheduling | KV memory | Notes (as documented) |
|---|---|---|---|
| **vLLM** | Continuous batching; V1 uses a unified per-step token budget with chunked prefill on by default | Paged blocks (default 16 tokens); prefix caching on by default in V1 | The origin of PagedAttention (paper) |
| **SGLang** | Continuous batching; cache-aware scheduling | RadixAttention: a radix tree over cached prefixes with LRU eviction and reference counts | The paper describes page size of one token; check current docs |
| **TGI** (Hugging Face) | Continuous batching | Paged attention | Documented as in maintenance mode at the time of research; verify before choosing it for new work |
| **DeepSpeed-FastGen** | Dynamic SplitFuse (prompt chunking and composition) | Blocked KV cache | Described in its paper and release notes |

Do not read this table as "all engines are the same". They differ in policies, defaults, supported features and how far each has moved from the original papers.

### Settings that matter conceptually

Names below are from vLLM's engine arguments, which I verified in the documentation I consulted; other engines have equivalents under other names.

| Setting (vLLM name) | What it controls | Trade-off |
|---|---|---|
| `max_num_seqs` | Maximum sequences scheduled in one iteration | Higher: more sharing of weight reads; also more KV demand and per-step latency |
| `max_num_batched_tokens` | Token budget per iteration (prompt chunks plus decode tokens) | Higher: better utilisation, longer iterations (hurts inter-token latency) |
| `max_model_len` | Longest sequence the engine accepts | Higher: allows long contexts; one long request can occupy many blocks |
| `gpu_memory_utilization` | Fraction of GPU memory the engine may use | Higher: bigger KV pool; less headroom for other processes and spikes |

### Metrics

Define these before you compare anything:

```
TTFT (time to first token)  = time of first output token − arrival time
                            ≈ queueing delay + prefill time (+ overhead)

ITL (inter-token latency)   = time between consecutive output tokens of ONE request
                              (also called TBT, time between tokens)

End-to-end latency          = completion time − arrival time
                            ≈ queueing delay + prefill + (N_out − 1) × ITL

Aggregate output throughput = total output tokens across all requests
                              ÷ measurement duration

Per-request token rate      ≈ 1 / ITL    (during decode)
```

> **Important.** Aggregate throughput is **not** per-request speed. Adding users can raise the first and lower the second at the same time.

**ILLUSTRATIVE calculation (assumed inputs, not data).** Assume queueing 0.4 s, prefill 0.3 s, ITL 25 ms, and 200 output tokens. Then TTFT = 0.7 s, decode time = 199 × 0.025 = 4.975 s, and end-to-end latency = 5.675 s. The per-request rate during decode is 40 tokens/s. If 8 such requests are decoding at the same time at that ITL, aggregate decode throughput is about 320 tokens/s. If you measure aggregate throughput, state whether the duration includes ramp-up, queueing and prefill, and whether input tokens are counted. Different choices give different numbers.

### One third-party measurement of batching

**MEASURED by others** (llama-batched-bench on an NVIDIA DGX Spark, Qwen2.5-Coder-7B, as reported in the Spark benchmark used in Publication 07): going from 1 to 32 parallel sequences raised total decode throughput from 29.1 to 589.2 tokens/s, while the rate per sequence fell from 29.1 to about 18.4 tokens/s.

CALCULATED from those figures: total throughput rose about 20.2× (not the ideal 32×), and per-sequence speed fell by about 37%.

> **Warning.** This shows only that sharing weight reads across sequences raises total throughput on that hardware. It was not run on vLLM, it is not an example of continuous batching with paged KV memory (those sequences were launched together), and it should not be used to predict any other system.

### What to watch on a live server

vLLM exposes Prometheus metrics, including running requests, waiting requests, KV-cache usage and preemption counts. Metric names have changed between versions, so read the names from your own `/metrics` endpoint. The useful patterns:

- **Waiting requests rising while KV usage is near 100%:** memory-limited admission.
- **Waiting requests rising with KV usage low:** the scheduler's limits (sequences or token budget) are the bottleneck.
- **Preemptions increasing:** the pool is too small for the load. Expect latency spikes, since preempted requests redo work (recompute) or wait for swap.

---

## 09. Trade-offs and Failure Modes

| Pressure | What happens | What to look at |
|---|---|---|
| **Compute saturation** | Past some batch size, a step takes longer and per-request speed falls without much throughput gain | Throughput vs concurrency curve on your hardware |
| **KV exhaustion** | No free blocks, so queueing or preemption | KV usage, preemptions |
| **Long contexts** | Few long requests consume many blocks and crowd out short ones | Distribution of context lengths |
| **Large batches** | Higher throughput, higher inter-token latency | ITL percentiles |
| **Scheduling overhead** | Per-iteration bookkeeping (CPU side) takes time even when the GPU is fast | CPU utilisation, step time vs GPU kernel time |
| **Prefill/decode interference** | A long prompt delays everyone's next token; chunking trades that against the prompt's own TTFT | ITL spikes when new prompts arrive |
| **Fairness and starvation** | Policies that favour efficiency (e.g. longest cached prefix first) can delay unlucky requests | Tail latency per request class |
| **Tail latency** | The average hides slow requests; the 99th percentile is what users complain about | P95/P99 TTFT and end-to-end latency |
| **Memory pressure** | GPU memory shared with weights and working buffers | `gpu_memory_utilization`, out-of-memory events |
| **Overload** | Queues grow without bound if arrivals exceed capacity | Admission limits, rejection, back-pressure |

![Conceptual throughput versus latency](p08-fig7-throughput-vs-latency.png)

*Figure 7. Conceptual only. Throughput tends to flatten as load grows while latency tends to climb. The shapes are schematic and carry no measured data; the real curve for your system is UNKNOWN until you measure it.*

**Throughput versus latency is a choice, not a defect.** A batch-processing job wants maximum throughput and tolerates long latency. An interactive chatbot cares about TTFT and ITL. The same engine can be tuned either way, which is why a single "tokens per second" number says little about which one you have.

**Chunked prefill is a trade, not a free fix.** Sarathi-Serve reports large gains from stall-free chunked scheduling, but its published abstract versions quote different headline figures for the same Falcon-180B setup, so those headline factors are **UNRESOLVED** here and not repeated. The qualitative claim (chunking lowers decode stalls at some cost to prompt latency) is consistent across SARATHI, Sarathi-Serve and DeepSpeed-FastGen.

---

## 10. Conclusion

Serving many users efficiently needs two separate mechanisms:

- **Continuous batching** decides *when* requests run, refilling capacity at every iteration so short requests do not wait for long ones.
- **Paged (block-based) KV allocation**, as in PagedAttention, decides *where* KV data lives, so memory is allocated as it is needed and reclaimed without compaction.

Together they raise how many users a GPU can serve, but they do not remove limits: KV memory is finite, long contexts and large batches cost latency, and every engine makes its own policy choices. A paper's best-case multiple tells you what is possible under its setup, not what you will get.

The next publication turns to making the weights themselves smaller: **Next: Publication 09, Quantization: Making Large Models Smaller.** Publication 10 will cover Speculative Decoding and Faster Token Generation.

---

## Sources

Primary sources consulted (research date: December 2026). Papers are REPORTED results unless stated.

1. Yu, G.-I. et al. *Orca: A Distributed Serving System for Transformer-Based Generative Models.* OSDI 2022. https://www.usenix.org/conference/osdi22/presentation/yu
2. Kwon, W. et al. *Efficient Memory Management for Large Language Model Serving with PagedAttention.* SOSP 2023. https://arxiv.org/abs/2309.06180
3. Agrawal, A. et al. *SARATHI: Efficient LLM Inference by Piggybacking Decodes with Chunked Prefills.* https://arxiv.org/abs/2308.16369
4. Agrawal, A. et al. *Taming Throughput-Latency Tradeoff in LLM Inference with Sarathi-Serve.* OSDI 2024. https://arxiv.org/abs/2403.02310
5. Holmes, C. et al. *DeepSpeed-FastGen: High-throughput Text Generation for LLMs via MII and DeepSpeed-Inference.* https://arxiv.org/abs/2401.08671
6. Zheng, L. et al. *SGLang: Efficient Execution of Structured Language Model Programs* (RadixAttention). https://arxiv.org/abs/2312.07104
7. vLLM documentation (design, automatic prefix caching, engine arguments, metrics). https://docs.vllm.ai
8. vLLM team. *vLLM V1: A Major Upgrade to vLLM's Core Architecture.* https://blog.vllm.ai/2025/01/27/v1-alpha-release.html
9. Hugging Face. *Text Generation Inference* (repository and documentation, status as of research date). https://github.com/huggingface/text-generation-inference
10. Publication 07 of this series (*The GPU Is Not Just Doing Math*), for the DGX Spark llama-batched-bench table and the Llama-2-7B KV-size example.

---

## Appendix. Technical Accuracy Review (for the editor)

**Nine mandatory distinctions: where each is made**

| Distinction | Where |
|---|---|
| Continuous batching is scheduling, not memory allocation | §01 table, §03 Important box |
| PagedAttention is not continuous batching | §06 Important box |
| KV memory depends on architecture, precision, length, implementation | §04 formula, table and caveats |
| Concurrency is not batch size | §04 |
| Throughput is not per-request latency | §08 Important box, §09 |
| Fragmentation is not simply unused capacity | §05 |
| Paging does not remove overhead | §06 Warning (20–26% kernel overhead, bounded internal waste) |
| Engines differ | §05 Important box, §08 table |
| Paper results need experimental context | §03, §06, §09 |

**Arithmetic re-run (all CALCULATED values reproduced by script):** OPT-13B 819,200 B/token and 1.5625 GiB for 2,048 tokens; Qwen2.5-7B-family 57,344 B/token and 224 MiB for 4,096 tokens; Llama-2-7B-style 524,288 B/token and 2.0 GiB for 4,096; block-allocation table; reservation example 1,748 of 2,048 (85.4%); 6,300 tokens ≈ 344.5 MiB; toy schedule 14 versus 12 steps with 20/28 and 20/24 slot use; Spark ratios 589.21 / 29.10 = 20.2× and per-sequence change −36.8%.

**Open items, stated plainly**

- **UNRESOLVED:** Sarathi-Serve's headline speed-up figures differ between abstract versions; none are quoted.
- **UNVERIFIED (not run):** I did not run vLLM, SGLang or TGI. No claim about their current speed is made, only documented design.
- **To confirm before publishing:** (a) the Orca description "no early end-of-sequence" for its synthetic workload is from my reading of the paper and should be re-checked against the text; (b) the Qwen2.5-Coder-7B variant's config should be checked against its own `config.json` (the 57,344 B/token figure uses the Qwen2.5-7B family values); (c) TGI's maintenance-mode status and vLLM metric and argument names should be re-checked against the release you target; (d) the vLLM design page was inaccessible to direct fetching, so its "historical" status and V1 defaults were read from search-returned documentation text.
- **Not included on purpose:** a widely repeated "23×" continuous-batching figure from a vendor blog post was not verified, so it is omitted.
- **Subjective:** the choice of which trade-offs to emphasise in Section 09 is an editorial judgement.
