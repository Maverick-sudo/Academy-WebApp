# Quantization: Making Large Models Smaller — Understanding Precision, Memory and Inference Performance

*How reducing numerical precision changes model size, memory consumption, computational efficiency and output quality.*

**AI, LLMs & Neural Networks: Transformers and Inference · Publication 09 of 10**

> **Evidence labels used in this article.**
> **VERIFIED**: checked against a primary source (paper, official documentation or source code).
> **MEASURED**: observed by running software. Each measurement says who ran it and on what.
> **CALCULATED**: arithmetic from stated inputs, so you can redo it.
> **REPORTED**: a result published by its authors, not reproduced here.
> **HYPOTHESIS**: a reasonable expectation, not confirmed.
> **UNKNOWN / UNRESOLVED**: the evidence does not settle it.
>
> **About the measurements made for this article.** They were run on a 2-CPU cloud machine with no GPU, using llama.cpp commit `196ccf48` (13 December 2026). They use **synthetic** weights (random or zero), not a trained model. They tell you about storage, memory allocation and numerical error. They tell you **nothing** about answer quality or GPU speed. For quality and speed this article relies on published results by others.

---

## 01. Why Numerical Precision Matters

A language model is, to a first approximation, billions of numbers. An "8B" model has about 8 billion learned **parameters** (weights), and each one has to be written down somewhere using a fixed number of **bits** (8 bits make 1 byte).

So the simplest estimate in this article is:

```
Weight memory ≈ parameter count × bytes per parameter
```

For a model with 8.03 billion parameters (the shape of Llama 3.1 8B):

| Bits per parameter | Bytes | Weight storage (CALCULATED) |
|---|---|---|
| 32 | 4 | 32.1 GB (29.9 GiB) |
| 16 | 2 | 16.1 GB (15.0 GiB) |
| 8 | 1 | 8.0 GB (7.5 GiB) |
| 4 | 0.5 | 4.0 GB (3.7 GiB) |

*1 GB = 10⁹ bytes. 1 GiB = 2³⁰ bytes. Tools mix them up, so check which one you are reading.*

Fewer bits mean less storage, and often fewer bytes to move for every generated token (Publication 07). The price is that fewer bits can represent fewer distinct values.

Two properties of a number format matter, and they are **not** the same thing:

- **Range:** how large and how small a value can be.
- **Precision:** how finely you can distinguish neighbouring values.

Keep the central question in mind for the rest of the article: what is being stored, how, what does it save, what does it cost, and how would you measure it?

> **Two independent decisions.** One choice sets how the model's **weights** are stored (for example `Q4_K_M`). A separate choice sets how the **KV cache** is stored while requests are processed (for example `F16` or `Q8_0`). Both affect memory. They affect different things, at different times, with different risks. Sections 03–06 cover the first; Section 07 covers the second.

---

## 02. Understanding Floating-Point Precision

A floating-point number is stored like scientific notation in binary, in three fields:

```
value = (−1)^sign × 1.fraction × 2^(exponent − bias)
```

The **exponent** bits set the range. The **fraction** bits set the precision. (Very small "subnormal" values and special values such as infinity follow extra rules.)

| Format | Sign / exponent / fraction bits | Largest finite value | Spacing just above 1.0 |
|---|---|---|---|
| **FP32** | 1 / 8 / 23 | about 3.4 × 10³⁸ | 2⁻²³ ≈ 0.00000012 |
| **FP16** | 1 / 5 / 10 | 65,504 | 2⁻¹⁰ ≈ 0.00098 |
| **BF16** | 1 / 8 / 7 | about 3.39 × 10³⁸ | 2⁻⁷ ≈ 0.0078 |

![Numerical precision comparison: bit allocation for FP32, FP16, BF16, INT8, and INT4](p09-fig1-precision-formats.jpg)

*Figure 1. Bit allocation of FP32, FP16, BF16, INT8 and INT4. Exponent bits buy range; fraction bits buy precision. Integer formats have no range of their own and depend on a scale.*

**FP32** is the usual reference format in training and numerical computing.

**FP16** halves the storage. Its small exponent is the catch. CALCULATED with NumPy: 65,504 survives conversion to FP16, 65,520 becomes infinity, and 0.00000001 becomes zero. Training in FP16 therefore commonly uses *loss scaling* to keep small gradients from vanishing ([Micikevicius et al.](https://arxiv.org/abs/1710.03740)).

**BF16** ("brain floating point") is also 16 bits, but spends them differently: the same exponent width as FP32, with only 7 fraction bits. **VERIFIED** ([Google Cloud](https://cloud.google.com/blog/products/ai-machine-learning/bfloat16-the-secret-to-high-performance-on-cloud-tpus)): this gives it essentially FP32's range, so it usually needs no loss scaling, at the cost of coarser steps than FP16.

So FP16 and BF16 are the same **size** and not interchangeable. FP16 is finer; BF16 reaches much further. Which matters depends on the values.

You will also meet **FP8**, in two variants ([Micikevicius et al.](https://arxiv.org/abs/2209.05433)): **E4M3** (4 exponent, 3 fraction bits; largest value 448) and **E5M2** (5 and 2; largest 57,344). With so little range, FP8 is normally used with a separate scale factor.

> **Important.** Converting an FP32 checkpoint to BF16 or FP16 is already a reduction in precision. It is usually mild, but it is not free by definition: the llama.cpp project measured a small but non-zero difference between Llama 3 8B in BF16 and in FP16 (mean KL divergence 0.000025, same top token 99.74% of the time; **MEASURED** by [llama.cpp](https://github.com/ggml-org/llama.cpp/blob/master/tools/perplexity/README.md), CPU backend).

---

## 03. From Floating Point to Integer Quantization

**Quantization** maps values from a finer representation onto a coarser one. For LLM weights, the common target is a small integer plus a scale that says what the integer means.

The standard *affine* scheme ([Jacob et al.](https://arxiv.org/abs/1712.05877) is the classic reference):

```
q  = clamp( Round(x / scale) + zero_point,  q_min, q_max )     quantize
x̂  = (q − zero_point) × scale                                  dequantize
error = x − x̂

x           original value
q           stored integer
scale       real-valued step between neighbouring integer levels
zero_point  the integer that represents 0.0
x̂           reconstructed value
```

**Worked example (CALCULATED).** Store values between −0.6 and 1.0 in unsigned 8-bit integers (0 to 255).

```
scale      = (1.0 − (−0.6)) / 255      = 0.0062745
zero_point = Round(0.6 / scale)        = 96
q(0.25)    = Round(0.25 / scale) + 96  = 136
x̂          = (136 − 96) × scale        = 0.25098
error      = 0.25 − 0.25098            = −0.00098
```

**Symmetric vs asymmetric.** A *symmetric* scheme fixes `zero_point = 0` and covers −m to +m. It is simple and cheap in arithmetic, but wastes levels if the data are lopsided. An *asymmetric* scheme covers the actual minimum to maximum, at the cost of storing and handling an offset. For comparison, the symmetric signed 8-bit version of the example (`scale = 1/127`) stores 0.25 as 32 and reconstructs 0.25197.

**Where error comes from.** Rounding to the nearest level costs up to half a step. Values outside the representable range are clipped. A single large **outlier** forces a large scale, which makes every other value in the same group coarser. That last point drives most of the design of real formats.

**When quantization happens.**

| Approach | Idea |
|---|---|
| **Post-training quantization (PTQ)** | Quantize an already trained model. No full retraining. This is what most downloadable quantized LLMs use. |
| **Quantization-aware training (QAT)** | Simulate quantization during training or fine-tuning so the model learns to tolerate it. Costs training effort. |

![The quantization process: mapping continuous weights to discrete low-bit formats and dequantization or quantized computation](p09-fig2-quantization-process.jpg)

*Figure 2. Original weights are scaled and rounded into a lower-bit representation. At run time they are either dequantized first, or used directly by a kernel written for that format.*

Real formats vary: scales can be per tensor, per channel, per group or per block; some store a minimum instead of a zero point; rounding may be chosen to reduce a weighted error rather than simply "nearest".

---

## 04. INT8 and INT4: Reducing Weight Memory

### INT8

Nominally half of FP16 and a quarter of FP32. **REPORTED:** [LLM.int8()](https://arxiv.org/abs/2208.07339) showed large Transformers running with roughly half the FP16 memory without measurable performance loss, by handling a small number of systematic **outlier features** in 16-bit and more than 99.9% of values in 8-bit. [SmoothQuant](https://arxiv.org/abs/2211.10438) takes another route to 8-bit weights *and* 8-bit activations: it mathematically shifts some of the difficulty from activations into weights before quantizing.

### INT4

Nominally a quarter of FP16. But 4 bits give only **16 levels**, so one scale for a whole tensor is usually far too coarse. 4-bit methods therefore quantize **small groups** of weights, each with its own scale, and use smarter error control:

- **REPORTED:** [GPTQ](https://arxiv.org/abs/2210.17323) uses approximate second-order information to adjust the remaining weights as it quantizes, reaching 3–4 bits with little accuracy loss in its evaluations.
- **REPORTED:** [AWQ](https://arxiv.org/abs/2306.00978) uses activation statistics to find the roughly 1% of weight channels that matter most and protects them.

Both use a small **calibration** dataset. Calibration that does not resemble your real inputs can protect the wrong things.

### Storage precision is not computation precision

Storing a weight in 4 bits does **not** mean the hardware multiplies 4-bit numbers. Depending on the engine:

- weights are **unpacked and dequantized** to FP16/BF16 just before multiplication, or
- a specialised kernel multiplies them with **8-bit** activations and applies scales to the results.

**VERIFIED** (llama.cpp source, CPU backend): the `Q4_0` kernel pairs 4-bit weights with activations converted to `Q8_0`, and `Q4_K` pairs them with `Q8_K`. The weights are 4-bit in memory; the dot product is not "4-bit inference". This is one backend; GPU paths differ.

**What it explains:** why the same INT4 model can be fast in one engine and disappointing in another.

---

## 05. Understanding GGUF Quantization Formats

Three things that are often blurred together:

| Term | What it is |
|---|---|
| **GGUF** | A **file format** (container): header, key–value metadata, tensor descriptions, then tensor data. It can hold FP32, FP16, BF16 or quantized tensors. ([specification](https://github.com/ggml-org/ggml/blob/master/docs/gguf.md), **VERIFIED**) |
| **Quantization strategy** | How values are turned into fewer bits. |
| **Type label** (e.g. `Q4_K_M`) | A recipe saying which block formats llama.cpp's quantizer applies to which tensors. |

### Blocks and scales

llama.cpp formats work on **blocks** of weights. Each block stores the small integers plus the information needed to decode them. **VERIFIED** (struct definitions in `ggml-common.h`), effective bits **CALCULATED**:

| Block format | Weights per block | Bytes per block | Effective bits/weight | What is in the block |
|---|---|---|---|---|
| `F16` | 1 | 2 | 16 | the value itself |
| `Q8_0` | 32 | 34 | 8.5 | 32 int8 + one FP16 scale |
| `Q4_0` | 32 | 18 | 4.5 | 32 4-bit values + one FP16 scale |
| `Q4_1` | 32 | 20 | 5.0 | `Q4_0` + an FP16 minimum (asymmetric) |
| `Q6_K` | 256 | 210 | 6.5625 | 6-bit values, 16 sub-block scales, one FP16 super-scale |
| `Q5_K` | 256 | 176 | 5.5 | 5-bit values, quantized sub-block scales and minimums, two FP16 super-values |
| `Q4_K` | 256 | 144 | 4.5 | 4-bit values, 8 sub-blocks of 32, each with a 6-bit scale and 6-bit minimum, plus two FP16 super-values |
| `Q3_K` | 256 | 110 | 3.4375 | 3-bit values, 6-bit sub-block scales, one FP16 super-scale |
| `Q2_K` | 256 | 84 | 2.625 | 2-bit values, 4-bit scales and minimums, two FP16 super-values |

The "K" formats quantize the scales themselves (**two levels** of scaling), so blocks can have local scales without paying 16 bits for each.

```
Effective bits per weight = total encoded bits / number of weights represented

Q4_K:  144 bytes × 8 / 256 weights = 4.5 bits
```

![Block-based GGUF quantization: grouped weight representation with local scaling metadata](p09-fig4-block-quantization.jpg)

*Figure 4. Two examples of block layouts: the single-scale `Q4_0` block and the hierarchical `Q4_K` block. Other GGUF formats use different layouts.*

### Why `Q4_K_M` is not "4 bits"

The `M` recipe deliberately gives some tensors more bits. To see the mix, I built a file with the tensor shapes of Llama 3.1 8B (all-zero data) and ran `llama-quantize --dry-run`. **MEASURED** (this article; sizes and type choices depend only on shapes and recipe here):

| `Q4_K_M` tensor type | Tensors | Size |
|---|---|---|
| `Q4_K` | 193 | 3,485.8 MiB |
| `Q6_K` (includes the output layer and some attention-value and FFN tensors) | 33 | 1,198.5 MiB |
| `F32` (normalisation weights, not quantized) | 65 | 1.3 MiB |
| **Total** | 291 | **4,685.3 MiB = 4.89 bits per weight** |

And the same dry run across several recipes:

| Recipe | Size (MiB) | Effective bits/weight | Smaller than F16 |
|---|---|---|---|
| F16 input | 15,317.0 | 16.00 | — |
| `Q8_0` | 8,137.6 | 8.50 | 46.9% |
| `Q6_K` | 6,283.0 | 6.56 | 59.0% |
| `Q5_K_M` | 5,459.9 | 5.70 | 64.4% |
| `Q4_K_M` | 4,685.3 | 4.89 | 69.4% |
| `Q4_0` | 4,437.8 | 4.64 | 71.0% |
| `Q3_K_M` | 3,825.3 | 4.00 | 75.0% |
| `Q2_K` | 3,024.4 | 3.16 | 80.3% |

```
Memory reduction (%) = (original − new) / original × 100
Q4_K_M:  (15,317.0 − 4,685.3) / 15,317.0 × 100 = 69.4%   (a pure 4-bit format would be 75%)
```

These agree with the sizes llama.cpp publishes for the real Llama 3.1 8B (for example 4.58 GiB for `Q4_K_M` and 7.95 GiB for `Q8_0`, [quantize README](https://github.com/ggml-org/llama.cpp/blob/master/tools/quantize/README.md)).

![Weight storage comparison across numerical precision formats](p09-fig3-weight-storage.jpg)

*Figure 3. Weight storage for an 8B-parameter model under different GGUF recipes. Sizes come from a shape-only dry run, not from GPU memory readings.*

### Other names you will see

- **IQ formats** (`IQ2_XXS` … `IQ4_NL`) are newer low-bit formats using lookup-style codebooks. Some of the smallest require an **importance matrix** (`imatrix`), a calibration file recording which weights mattered on sample text (**VERIFIED**, `llama-quantize` source).
- An `imatrix` can also be used with other recipes. It changes **which values get chosen**, not the file size.
- Recipes change between llama.cpp versions. Two files with the same label, made by different versions or with and without an `imatrix`, can differ in quality and size.

> **Warning.** "4-bit" describes a family, not a file. `Q4_0` and `Q4_K_M` differ in block structure, tensor mix, size and, as Section 10 shows, quality.

---

## 06. Weight Quantization: What Actually Changes?

Weight quantization changes **only the stored representation of the learned parameters**. It does not change the number of parameters, the architecture, the number of layers, or the size of the KV cache.

At run time:

```
stored block  →  (decode scales)  →  reconstructed weights x̂  →  matrix multiply
                                      x̂ = x + small error
```

Each layer now computes with slightly different weights. Each output carries a small error into the next layer. Often these errors partly cancel and the next-token probabilities barely move; sometimes they change which token ranks first, and in generation one different token changes everything after it.

### A numerical experiment

To see how error grows as bits shrink, I quantized 4.2 million synthetic values (normal distribution, standard deviation 0.02) with llama.cpp's own routines, decoded them, and compared. A second run multiplied 0.1% of the values by 20 to create outliers. **MEASURED** (this article; synthetic data, no `imatrix`).

| Format | Bits/weight | Relative RMS error, plain | Relative RMS error, with outliers |
|---|---|---|---|
| `F16` | 16 | 0.021% | 0.021% |
| `BF16` | 16 | 0.166% | 0.166% |
| `Q8_0` | 8.5 | 0.54% | 0.81% |
| `Q6_K` | 6.56 | 1.78% | 2.42% |
| `Q5_K` | 5.5 | 3.61% | 4.15% |
| `Q5_0` | 5.5 | 4.27% | 6.34% |
| `Q4_K` | 4.5 | 7.13% | 8.20% |
| `Q4_0` | 4.5 | 8.59% | 11.23% |
| `Q3_K` | 3.44 | 15.09% | 15.11% |
| `Q2_K` | 2.63 | 29.64% | 28.10% |

```
relative RMS error = sqrt( Σ(x − x̂)² / Σx² )
```

What to take from it:

1. Error rises steeply as bits fall.
2. **At equal bits, design matters:** `Q4_K` beats `Q4_0`, and `Q5_K` beats `Q5_0`.
3. Outliers hurt the single-scale formats (`Q4_0`, `Q5_0`) more.

> **Important.** This is *reconstruction error on random numbers*, not model quality. llama.cpp's quantizers are not built to minimise exactly this figure, and a trained model's sensitivity is uneven across tensors.

### Why some models tolerate it better

Parameter distributions, outliers, architecture, training, model size and the quantization method all play a part. A concrete case (**MEASURED** by llama.cpp): with `Q2_K`, perplexity rose by about 11% for Llama 2 7B and about 56% for Llama 3 8B, against their own FP16 versions. Why Llama 3 was so much more sensitive is **UNRESOLVED** by that data.

---

## 07. KV-Cache Precision: Quantizing Memory During Inference

This is the second, independent decision.

### What the cache holds and why it grows

Publication 03 explained that each attention layer stores a **key** and a **value** vector for every token processed so far, so they are not recomputed. The cache therefore grows with every token. With several users, each request has its own history (Publications 03 and 08), so demand multiplies. Sharing a common prefix can reduce that.

```
KV-cache bytes ≈ 2 × L × H_kv × D × T × B

2     keys and values
L     number of layers that keep a KV cache
H_kv  number of key/value heads (Publication 04)
D     head dimension
T     cached tokens (all requests together)
B     bytes per stored element
```

Weight quantization does not appear anywhere in that formula. A 4-bit model with an FP16 cache has exactly the same KV cache as the FP16 model.

### Cache formats

These are the types llama.cpp accepts for `--cache-type-k` and `--cache-type-v` (**VERIFIED**, source; default `f16`), with `B` **CALCULATED** from block layouts:

| Cache type | B (bytes per element) | Note |
|---|---|---|
| `f32` | 4 | |
| `f16` (default), `bf16` | 2 | |
| `f8_e4m3` (FP8) | about 1 | plus a small number of scales; not supported for every architecture |
| `q8_0` | 1.0625 | 34 bytes per 32 elements |
| `q5_1` / `q5_0` | 0.75 / 0.6875 | |
| `q4_1` / `iq4_nl` / `q4_0` | 0.625 / 0.5625 / 0.5625 | |

`Q4_K_M` is **not** a cache type. It is a recipe for weight files. Other engines offer other choices: vLLM has FP8 and TurboQuant variants (below); research systems go to 2 bits.

### Does the formula match what an engine allocates?

I asked llama.cpp to create a context using small synthetic models that keep the KV-relevant shape (layers, KV heads, head dimension) and recorded the buffer it reported. **MEASURED** (this article, CPU backend):

| Cache type | 28 layers, 4 KV heads, D=128 (Qwen2.5-7B shape), 4,096 tokens |
|---|---|
| `f32` | 448 MiB |
| `f16` / `bf16` | 224 MiB |
| `f8_e4m3` | 112 MiB |
| `q8_0` | 119 MiB |
| `q5_0` | 77 MiB |
| `q4_0` | 63 MiB |

For the Llama 3.1 8B shape (32 layers, 8 KV heads, D=128):

| Tokens | K / V | Buffer (MEASURED) |
|---|---|---|
| 4,096 | f16 / f16 | 512 MiB |
| 32,768 | f16 / f16 | 4,096 MiB |
| 32,768 | q8_0 / q8_0 | 2,176 MiB |
| 32,768 | q4_0 / q4_0 | 1,152 MiB |
| 32,768 | f16 / q8_0 | 3,136 MiB |

Every figure equals the formula. Two more observations:

- Keys and values can use **different** types (last row).
- Splitting 32,768 tokens of total context across 8 slots gave the same 4,096 MiB as one slot, both with a unified and with a split cache. In llama.cpp the context setting is a total budget; other engines and settings may define it per request.

The quantized types also allocated a small extra "rotation" buffer (2.19 MiB here), explained below.

![KV-cache memory growth: impact of precision on token scaling](p09-fig6-kv-growth.jpg)

*Figure 6. KV-cache size grows linearly with cached tokens. Lower cache precision changes the slope. Llama 3.1 8B shape, calculated values.*

![Weight precision vs. KV-cache precision: two independent memory consumers](p09-fig5-weights-vs-kv.jpg)

*Figure 5. Two independent memory consumers: model weights (weight precision) and KV cache (cache precision). The same weight file can be paired with different cache types.*

### The cost: quantize, store, dequantize

A quantized cache adds work: new keys and values are quantized when written and decoded when attention reads them. In return, each step reads fewer KV bytes. Whether the result is faster or slower depends on the kernel and on context length.

**REPORTED** ([vLLM FP8 KV-cache post](https://github.com/vllm-project/vllm-project.github.io/blob/main/_posts/2026-04-22-fp8-kvcache.md), H100, single request, Llama-3.1-8B): inter-token latency grew with context at about 54% of the BF16 rate, but had a slightly higher fixed cost, so FP8 paid off only beyond roughly 7,000 tokens. At 8 concurrent requests, output throughput rose from 450 to 518 tokens/s. Another model in the same post (head dimension 256) had **slower prefill**.

**REPORTED** ([vLLM TurboQuant study](https://github.com/vllm-project/vllm-project.github.io/blob/main/_posts/2026-05-11-turboquant.md), May 2026, vLLM 0.20.2): TurboQuant variants gave more cache capacity than FP8 (roughly 2.3× to 3.7× depending on variant and model, versus 2× for FP8, relative to BF16) but ran at about 66–80% of BF16 throughput on the two models benchmarked, because values are decoded back to BF16. FP8 matched BF16 throughput.

### The quality risk

The cache holds the information attention retrieves. Error there affects every later token that looks back.

**Longer and harder tasks can expose it.** A short chat test can look fine while retrieval over 100,000 tokens, or a long chain of reasoning, degrades.

| Evidence | Finding |
|---|---|
| **MEASURED** by llama.cpp contributors ([PR #7412](https://github.com/ggml-org/llama.cpp/pull/7412), F16 weights) | Perplexity: F16 cache 6.232, `q8_0` 6.234, `q5_0` 6.279, `q4_1` 6.343, `q4_0` 6.438. The author found keys more sensitive than values. The model is not named on the page. |
| **MEASURED** by llama.cpp contributors ([PR #21038](https://github.com/ggml-org/llama.cpp/pull/21038), gpt-oss-20b, AIME25 maths, 240 attempts per row) | **Without** rotation: F16 37.9%, `q8_0` 31.7%, `q4_0` 2.0%. **With** rotation: `q8_0` 37.1%, `q4_0` 21.7%. |
| Same PR, perplexity, Qwen3 0.6B | `q4_0` cache without rotation: 62.0 against 13.7 for F16 (badly broken). With rotation: 46.3 (still badly broken). |
| **REPORTED** vLLM FP8 post | Mostly within 1–2 points on reasoning tests; on some long-context setups recovery was about 93–98%. One model (Kimi-K2.5) was consistently worse with uncalibrated scales. |
| **REPORTED** vLLM TurboQuant study | Qwen3-30B long-context score: BF16 45.8%, FP8 43.1%, the most aggressive 3-bit variant 31.2%. |
| **REPORTED** [KIVI](https://arxiv.org/abs/2402.02750) | A 2-bit scheme (per-channel for keys, per-token for values) kept almost the same quality on the models and tasks it tested, with up to 2.6× less peak memory. |

**Rotation** is a trick in which vectors are mixed by a fixed orthogonal (Hadamard) matrix before quantizing and unmixed afterwards. It spreads outliers across dimensions so each block's scale fits better. Current llama.cpp applies it to quantized K or V when the head dimension permits (a multiple of 64), so **results from older versions may not apply to yours, and vice versa**.

Also **VERIFIED** (llama.cpp source): a quantized V cache requires the flash-attention path, and a block-quantized K cache requires the head dimension to divide evenly into blocks.

> **Warning.** Quantized KV results are not transferable. `q4_0` was close to usable on one model and destroyed another. Test your model, your engine version and your context lengths. KIVI's 2-bit result and llama.cpp's `q4_0` failures do not contradict each other: they are different methods.

### More room is not automatically more users

Halving `B` roughly doubles the tokens that fit in a fixed cache budget. That *permits* longer contexts or more concurrent requests. It does not guarantee them: the model's maximum context length, scheduler limits (`max_num_seqs` and similar), compute and latency targets can all bind first.

---

## 08. Model Size vs Actual GPU Memory

A model file size answers "how big are the weights on disk?", not "how much memory will serving need?"

```
Total GPU memory ≈ weight memory + KV-cache memory + runtime/workspace memory
```

This is an **accounting model**, not an allocator equation. Runtime/workspace includes:

- temporary computation buffers (they grow with batch size),
- framework and engine allocations,
- accelerator context overhead (for example CUDA's),
- graph, scale or rotation buffers and alignment.

Its size depends on the engine and configuration. It is **not** given a measured value here.

![Total GPU memory consumption in LLM inference: weights, KV cache, and runtime workspace](p09-fig7-total-memory.jpg)

*Figure 7. Weights + KV cache + runtime/workspace = total inference memory. Changing one does not change the others.*

### Same file, different deployments

**CALCULATED.** Llama 3.1 8B shape, `Q4_K_M` weights (4.58 GiB), FP16 cache costs 128 KiB per token. I *assume* 1.5 GiB of runtime/workspace and a 24 GiB card.

| Deployment | Cached tokens | KV (FP16) | Total | Fits 24 GiB? |
|---|---|---|---|---|
| 1 user, 8K context | 8,192 | 1.0 GiB | 7.1 GiB | yes |
| 16 users, 8K each | 131,072 | 16.0 GiB | 22.1 GiB | yes, barely |
| 16 users, 16K each | 262,144 | 32.0 GiB | 38.1 GiB | **no** |
| 16 users, 16K each, `q8_0` cache | 262,144 | 17.0 GiB | 23.1 GiB | yes, barely |

*These assume every user fills the whole context and shares nothing.*

### How weight and cache precision combine

**CALCULATED**, same assumptions: the approximate number of cached tokens that fit.

| Weights ↓ / Cache → | F16 | Q8_0 | Q4_0 |
|---|---|---|---|
| **F16** (14.96 GiB) | ~62,000 | ~116,000 | ~220,000 |
| **Q8_0** (7.95 GiB) | ~119,000 | ~224,000 | ~424,000 |
| **Q4_K_M** (4.58 GiB) | ~147,000 | ~276,000 | ~522,000 |

The table shows capacity only. The bottom-right cell is also the one with the most quality risk.

### Why a model can load and then fail

- The KV cache may be reserved at start-up, or grow on demand (engines differ).
- Workspace can rise with larger batches or long prompts.
- With on-demand allocation, running out appears only under load, as preemptions or out-of-memory errors (Publication 08).

> **Important.** With an engine that pre-reserves a fixed share of GPU memory (vLLM's `gpu_memory_utilization`), quantizing may not lower the number `nvidia-smi` shows at all. The saving appears as **more KV capacity inside the reservation**. Read the engine's own memory report.

---

## 09. Hardware Compatibility and Performance

Five different claims, often collapsed into one:

```
smaller file  ≠  less runtime memory  ≠  fewer bytes moved  ≠  faster computation  ≠  higher throughput
```

Each can follow from the previous one. None is guaranteed to.

### What decides speed

- **Memory bandwidth.** Single-request decode is often limited by reading weights (Publication 07), so smaller weights help.
- **Decode cost.** Unpacking sub-blocks, scales or 3-bit fields takes instructions.
- **Kernel availability.** A well-optimised 8-bit kernel can beat a poor 3-bit one.
- **Native hardware types.** Support differs by generation. NVIDIA lists INT4 among A100 Tensor Core types ([Ampere](https://developer.nvidia.com/blog/nvidia-ampere-architecture-in-depth)), while its Hopper description lists FP8, FP16, BF16, TF32, FP64 and INT8 but not INT4 ([Hopper](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/)). Newer hardware adds 4-bit floating formats ([NVIDIA NVFP4](https://developer.nvidia.com/blog/introducing-nvfp4-for-efficient-and-accurate-low-precision-inference), [AMD MXFP4](https://rocm.blogs.amd.com/software-tools-optimization/mxfp4-mxfp6-quantization/README.html)). A data type in hardware helps only if your format and kernel actually use it.
- **Batch size and phase.** Prefill and large batches are more compute-bound, where fewer bytes matter less.

### Evidence: fewer bits can be slower

**MEASURED** by the authors of llama.cpp's K-quants ([PR #1684](https://github.com/ggml-org/llama.cpp/pull/1684), 2023, LLaMA 7B, milliseconds per token, one token at a time):

| Format | File | RTX 4080 | Apple M2 Max ("@4th") | Ryzen 7950X ("@4th") |
|---|---|---|---|---|
| F16 | 13.0 GB | 60 | 116 | 214 |
| `Q6_K` | 5.15 GB | 18.3 | 75 | 93 |
| `Q4_K_M` | 3.80 GB | 16.0 | 55 | 71 |
| `Q4_K_S` | 3.56 GB | 15.5 | 50 | 68 |
| `Q3_K_S` | 2.75 GB | **18.6** | **81** | 58 |

*Lower is faster. "@4th" is the page's label (probably 4 threads: **HYPOTHESIS**). Old code; today's kernels differ.*

`Q3_K_S` is smaller than `Q4_K_S` yet slower on the RTX 4080 and much slower on the M2 Max, while faster on the Ryzen. The ranking depends on the hardware and kernels. Note also that F16 to `Q4_K_M` shrank the file 3.4× and sped up the RTX 4080 by 3.75×, but the CPU by only 3.0× and the M2 by 2.1×.

A newer table in llama.cpp's [quantize README](https://github.com/ggml-org/llama.cpp/blob/master/tools/quantize/README.md) (Llama 3.1 8B) shows generation at 29.2 tokens/s for F16, 50.9 for `Q8_0` and 71.9 for `Q4_K_M`, while **prompt processing** was 923, 865 and 822 tokens/s: the *reverse* order. The hardware is not stated there (**UNKNOWN**), so read it as a shape, not a benchmark.

**REPORTED** ([QServe](https://arxiv.org/abs/2405.04532)): existing INT4 serving methods added 20–90% runtime overhead from dequantization on GPUs, which can cancel the benefit at large batch sizes. QServe's own design reports throughput gains over TensorRT-LLM by attacking exactly that overhead.

### Engine support

Formats are not universal. vLLM documents AWQ, GPTQ, FP8, INT4/INT8 and other routes with a [hardware compatibility table](https://docs.vllm.ai/en/stable/features/quantization/) (**VERIFIED**); llama.cpp is built around GGUF types. A file that runs on one engine, backend or GPU generation may not run, or may run slowly, on another. Check the table for the version you deploy.

---

## 10. Quality Degradation and Evaluation

### What to measure

| Measure | What it tells you | Limit |
|---|---|---|
| **Reconstruction error** | How far weights moved | Says little about behaviour |
| **Logit / KL divergence vs the reference** | How much next-token probabilities changed | An average can hide rare large changes |
| **Same top token** | How often both pick the same first choice | Ignores the rest of the distribution |
| **Perplexity** | How well the model predicts held-out text | Not the same as usefulness; compare only with identical settings |
| **Task benchmarks** | Reasoning, code, retrieval, tool use | Only covers the tasks you include |
| **Long-context tests** | Retrieval and synthesis over long inputs | Expensive, often skipped |
| **Repeated runs** | Consistency | Needs many samples |

```
perplexity = exp( − (1/N) × Σ ln p(correct token) )      lower is better
KL(reference ‖ quantized) = Σ p_ref × ln(p_ref / p_q)    0 means identical
```

### A real weight-quantization scoreboard

**MEASURED** by llama.cpp ([perplexity README](https://github.com/ggml-org/llama.cpp/blob/master/tools/perplexity/README.md)): Llama 3 8B, CUDA, RTX 4090, Wikitext-2, revision `f364eb6f`.

| Weights | Size (GiB) | Perplexity | KL vs FP16 |
|---|---|---|---|
| F16 | 14.97 | 6.233 | 0.0006 (measurement floor) |
| `Q8_0` | 7.96 | 6.234 | 0.0014 |
| `Q6_K` | 6.14 | 6.253 | 0.0055 |
| `Q5_K_M` | 5.33 | 6.289 | 0.0108 |
| `Q4_K_M` with imatrix | 4.58 | 6.383 | 0.0282 |
| `Q4_K_M` | 4.58 | 6.407 | 0.0313 |
| `Q4_0` | 4.34 | 6.700 | 0.0719 |
| `Q3_K_M` | 3.74 | 6.888 | 0.1019 |
| `Q2_K` | 2.96 | 9.752 | 0.4451 |

In the same project's data, `Q4_K_M` picked the same top token as FP16 **91.9%** of the time and `Q8_0` **97.7%**.

Things worth noticing:

- `Q4_K_M` and `Q4_0` are both "4-bit" and differ by more than 2× in KL divergence, for a 0.24 GiB size difference.
- The calibration file (`imatrix`) improved `Q4_K_M` without changing its size.
- Below about 3–4 bits the loss grows sharply for this model.

### Averages hide tasks

- **REPORTED** ([long-context study](https://arxiv.org/abs/2505.20276), Llama-3.1 and Qwen-2.5 models): 8-bit lost about 0.8% on average; 4-bit methods lost 1.8% (AWQ), 2.7% (GPTQ) and 6.9% (BitsAndBytes NF4), with drops of up to 59% in the worst case, more on long inputs and non-English text.
- **REPORTED** ([reasoning-model study](https://arxiv.org/abs/2504.04823)): 8-bit weights and activations, or 4-bit weights with 16-bit activations, kept reasoning accuracy; lower bit widths carried significant risk, depending on model and task.

A small numerical change can be invisible on easy questions and decisive on a problem where one wrong digit ruins a long derivation. Test **your** tasks, at **your** context lengths, against the same model in its higher-precision form.

> **A minimal evaluation plan.** (1) Fix a reference (the highest precision you can run). (2) Change one thing: weights *or* cache. (3) Compare KL or perplexity on text like yours. (4) Run your real tasks, including your longest ones, several times. (5) Then change the other thing, and test the **combination**: the two errors can interact.

---

## 11. Practical Quantization Decisions

| Situation | First thing to try | Then check |
|---|---|---|
| **Model does not fit** | Lower **weight** precision (`Q8_0` → `Q6_K` → `Q4_K_M`); or a smaller model | Quality against the reference; GPU/CPU split if still too big |
| **Weights fit, little room for KV** | Lower **cache** precision (FP8 or `q8_0`), or a shorter context | Long-context quality; engine support |
| **Need longer context** | Cache precision, then weight precision to free room | The model's own context limit; retrieval tests at full length |
| **Need more concurrent users** | Cache precision, paged allocation, prefix sharing (Publication 08) | Scheduler limits and latency percentiles, not just capacity |
| **Decode is bandwidth-limited** | Smaller weights with a good kernel for your hardware | Measure; do not infer speed from size |
| **Quality matters more than memory** | Stay at BF16/FP16, or 8-bit; keep the cache at 16-bit | Add hardware before adding risk |

![The quantization trade-off space: memory consumption, inference performance, and output quality](p09-fig8-tradeoff.jpg)

*Figure 8. Conceptual only: memory, speed and quality pull against one another. There is no universal curve.*

### llama.cpp / GGUF

```
# weights: chosen by which file you load
llama-server -m model-Q4_K_M.gguf -c 16384 -ngl 99

# cache: chosen separately, at run time
llama-server -m model-Q4_K_M.gguf -c 16384 -ngl 99 -fa on \
             --cache-type-k q8_0 --cache-type-v q8_0
```

Read the start-up log: llama.cpp prints the weight buffer, KV buffer and compute buffers separately. That log is your best evidence.

### vLLM

```
# weights: load a quantized checkpoint (for example an AWQ, GPTQ or FP8 model)
# cache:
vllm serve <model> --kv-cache-dtype fp8
```

Check the engine's documentation for your version, model architecture and GPU.

### A starting point, not a rule

**Subjective recommendation:** for a general assistant on limited hardware, `Q4_K_M` or `Q5_K_M` weights with a 16-bit cache is a sensible first test; if the cache is the constraint, try an 8-bit cache next; treat 4-bit caches and sub-4-bit weights as experiments that must earn their place in your evaluation. No format is optimal everywhere.

### What to record

| Measurement | Context to capture |
|---|---|
| Model | exact name and revision |
| Weight format | exact recipe, imatrix or not, quantizer version |
| Cache format | K and V types |
| Hardware | GPU/accelerator, driver |
| Engine | name, version, relevant flags |
| Context and concurrency | prompt length, total length, slots, batch |
| Memory | weights, KV, buffers, total |
| Speed | TTFT, prefill tokens/s, decode tokens/s |
| Quality | method, dataset, number of runs, results |

---

## Conclusion

Quantization is one idea applied to two different things.

- **Weights** are fixed, loaded once and read constantly. Lower precision makes the model fit and often makes single-request decode faster.
- **The KV cache** grows while you serve. Lower precision buys context and concurrency.

Both trade accuracy for bytes. Neither promises speed. The label on a file does not tell you its effective bit rate, its memory footprint in service or its behaviour on your tasks. Those you measure.

So far the series has made each step of generation cheaper or better shared. One limit remains: an autoregressive model still produces its tokens one after another. **Next: Publication 10, Speculative Decoding and Faster Token Generation.**

---

## Sources

Research date: 13 December 2026. Source code references are to llama.cpp commit `196ccf48`.

1. llama.cpp: repository source (`ggml-common.h`, `llama-quant.cpp`, `llama-context.cpp`, `llama-kv-cache.cpp`, `common/arg.cpp`). https://github.com/ggml-org/llama.cpp
2. llama.cpp quantize README (sizes and speeds, Llama 3.1 8B). https://github.com/ggml-org/llama.cpp/blob/master/tools/quantize/README.md
3. llama.cpp perplexity README (quality scoreboard). https://github.com/ggml-org/llama.cpp/blob/master/tools/perplexity/README.md
4. llama.cpp PR #1684, K-quants. https://github.com/ggml-org/llama.cpp/pull/1684
5. llama.cpp PR #7412, quantized K/V cache. https://github.com/ggml-org/llama.cpp/pull/7412
6. llama.cpp PR #21038, rotation for quantized KV cache. https://github.com/ggml-org/llama.cpp/pull/21038
7. GGUF specification. https://github.com/ggml-org/ggml/blob/master/docs/gguf.md
8. Micikevicius et al., *Mixed Precision Training*. https://arxiv.org/abs/1710.03740
9. Micikevicius et al., *FP8 Formats for Deep Learning*. https://arxiv.org/abs/2209.05433
10. Google Cloud, *BFloat16*. https://cloud.google.com/blog/products/ai-machine-learning/bfloat16-the-secret-to-high-performance-on-cloud-tpus
11. Jacob et al., *Quantization and Training of Neural Networks for Efficient Integer-Arithmetic-Only Inference*. https://arxiv.org/abs/1712.05877
12. Dettmers et al., *LLM.int8()*. https://arxiv.org/abs/2208.07339
13. Xiao et al., *SmoothQuant*. https://arxiv.org/abs/2211.10438
14. Frantar et al., *GPTQ*. https://arxiv.org/abs/2210.17323
15. Lin et al., *AWQ*. https://arxiv.org/abs/2306.00978
16. Liu et al., *KIVI: 2-bit KV-cache quantization*. https://arxiv.org/abs/2402.02750
17. Lin et al., *QServe*. https://arxiv.org/abs/2405.04532
18. vLLM, *FP8 KV cache* (April 2026). https://github.com/vllm-project/vllm-project.github.io/blob/main/_posts/2026-04-22-fp8-kvcache.md
19. vLLM / Red Hat AI, *TurboQuant study* (May 2026). https://github.com/vllm-project/vllm-project.github.io/blob/main/_posts/2026-05-11-turboquant.md
20. vLLM quantization documentation. https://docs.vllm.ai/en/stable/features/quantization/
21. *Does quantization affect models' performance on long-context tasks?* https://arxiv.org/abs/2505.20276
22. *Quantization Hurts Reasoning? An Empirical Study on Quantized Reasoning Models*. https://arxiv.org/abs/2504.04823
23. NVIDIA: Ampere and Hopper architecture blogs; NVFP4 blog. AMD: ROCm MXFP4/MXFP6 blog. (Linked in Section 09.)
