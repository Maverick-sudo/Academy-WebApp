# Beyond Attention: State Space Models and Hybrid Architectures

**AI & LLM Engineering — Publication 06**

*Can a model process long sequences efficiently by keeping a compact internal state, instead of repeatedly comparing each token against everything that came before?*

> 📌 **Where this fits.** Publications 01–05 covered GPU economics, prefill vs decode, the KV cache, MHA/GQA/MQA and FlashAttention. This article asks what happens when you change the sequence mixer itself. It assumes you know those ideas and revisits them only for comparison.

---

## Contents

1. The problem with sequence processing
2. What is a state space model?
3. From classical SSMs to S4
4. Mamba: making SSMs selective
5. How Mamba processes sequences efficiently
6. Attention vs state space models
7. Why hybrid architectures emerged (Jamba)
8. Mamba-2, state space duality and Mamba-3
9. What this means for LLM inference
10. Sources and benchmark attribution

---

## 1. The problem with sequence processing

A Transformer layer lets every token look at every earlier token. Each token is projected into a query, a key and a value, and the output for a position is a weighted sum of values:

```text
Attention(Q, K, V) = softmax( Q Kᵀ / √d_k ) V
```

That `Q Kᵀ` product scores every pair of positions. For a sequence of length `T`, a conventional full-attention layer computes on the order of `T²` scores. This is the **quadratic computation** problem.

Inference adds a second cost. To generate token `t+1`, the model needs the keys and values of all `t` earlier tokens. Recomputing them every step would be wasteful, so the engine stores them: the **KV cache**. From Publication 03, its size for one sequence is:

```text
M_kv = 2 × L × C × H_kv × d_head × bytes
        │    │   │     │       │
        │    │   │     │       └─ head dimension
        │    │   │     └───────── KV heads (fewer with GQA/MQA)
        │    │   └─────────────── cached tokens (context length)
        │    └─────────────────── attention layers
        └──────────────────────── one K and one V
```

> **Illustrative example (hypothetical configuration, FP16).** 32 attention layers, 8 KV heads, head dimension 128, 2 bytes per element:
> `2 × 32 × 8 × 128 × 2 = 131,072 bytes = 128 KiB per token`.
> At 262,144 tokens that is **32 GiB for a single sequence**. This configuration matches the "Mistral" row (32 GB at 256K context, 16-bit) in the Jamba paper's KV-cache table, which makes it a convenient reference point.

Attention is an explicit memory: every past token's key and value stays available, which is why it retrieves so well. The price is that memory, and the work done against it at every decode step, grows with context.

Earlier articles in this series reduced that price without changing the idea: GQA and MQA shrink `H_kv`, and FlashAttention reduces memory traffic. This article takes the other route and asks whether the model should store the history at all.

> **[DIAGRAM 1 — Transformer attention versus recurrent state processing]**

```text
ATTENTION                                   RECURRENT STATE

 x1 x2 x3 x4 x5   (all kept)                x1 → [state] → x2 → [state] → x3 ...
  ▲  ▲  ▲  ▲  │                                   h1          h2
  └──┴──┴──┴──┘                              each step reads the previous state
 token 5 compares itself to every            and the new token, writes a new state
 cached token → cache grows with T           → memory does not grow with T
```

---

## 2. What is a state space model?

A **state space model** (SSM) describes a system in terms of four things:

| Concept | Role |
|---|---|
| **Input** `u` | What arrives at each moment (here: a token's representation) |
| **Internal state** `h` | A vector carried forward in time; the system's memory |
| **State transition** | How the state changes by itself and in response to input |
| **Output** `y` | What the system reads out of its state |

The word "state space model" is very broad. The Mamba paper notes it covers everything from Kalman filters to hidden Markov models. In this article, "SSM" means the *structured* SSMs used in deep learning (S4 and its descendants).

### The continuous-time form

```text
dh(t)/dt = A·h(t) + B·u(t)
y(t)     = C·h(t) + D·u(t)
```

| Symbol | Meaning |
|---|---|
| `u(t)` | Input signal |
| `h(t)` | Internal state, a vector of N numbers |
| `y(t)` | Output signal |
| `A` (N×N) | **State transition dynamics**: how the state evolves and decays on its own |
| `B` (N×1) | **Input-to-state mapping**: how the input is written into the state |
| `C` (1×N) | **State-to-output mapping**: how the output is read from the state |
| `D` | **Direct input-to-output contribution**: a skip path that bypasses the state |

> 📌 The S4 paper writes `D`. The Mamba paper's equations omit it. `D` can be viewed as a skip connection.

In deep learning the same SSM is typically applied independently to each channel of the input. If a layer has `d_inner` channels (the Mamba paper calls this `D`, not to be confused with the matrix above) and state size `N`, the layer's total state per sequence is `d_inner × N` numbers.

> **[DIAGRAM 2 — Basic state-space input/state/output flow]**

```text
          ┌────────────────────────────────┐
  u ───B──►  h  ──(evolves via A)──┐       │
          │  ▲                     │       │
          │  └─────────────────────┘       ├──C──► y
  u ───────────────────D───────────────────┘
          └────────────────────────────────┘
```

### Discretization: from continuous time to tokens

Text arrives as discrete tokens, so the continuous system is converted into a recurrence using a step size **Δ** (delta). This step is called *discretization*. One common rule, the **zero-order hold** (ZOH), gives:

```text
Ā = exp(Δ·A)
B̄ = (Δ·A)⁻¹ (exp(Δ·A) − I) · Δ·B
```

and the recurrence the model actually runs:

```text
h_t = Ā · h_(t−1) + B̄ · u_t
y_t = C · h_t + D · u_t
```

You do not need the derivation. What matters is the structure: **each new state is a decayed copy of the old state plus a write of the new input**. Δ controls how much time passes per token, so it governs both how fast the old state fades (through `Ā`) and how strongly the new input is written (through `B̄`).

> ⚠️ **A practical footnote.** The Mamba-3 paper observes that the released Mamba-1 and Mamba-2 implementations used a further simplification (B̄ ≈ Δ·B, which it names "exponential-Euler") rather than the full ZOH formula the Mamba paper states. It also notes that S4 itself used a bilinear (trapezoidal) rule, while later diagonal variants such as S4D and S5 used ZOH. The conceptual picture is unchanged.

### An analogy, and its limit

Think of a **continuously updated working summary**: after each page you revise your notes instead of keeping every page. That is the intuition behind carrying information in `h`.

The analogy has a limit that matters. A learned state is **not a human-readable summary**. It is a vector of numbers whose meaning is distributed across dimensions and shaped by training. Nothing guarantees it keeps any particular fact.

> **[DIAGRAM 3 — State evolution across tokens]**

```text
 token:     x1        x2        x3        x4
             │         │         │         │
 state: h0 ─►h1 ──────►h2 ──────►h3 ──────►h4
             │         │         │         │
 output:     y1        y2        y3        y4
 (each h_t depends only on h_(t−1) and x_t)
```

---

## 3. From classical SSMs to S4

### Origins and the long-range problem

State space models come from control theory and signal processing; the Mamba paper traces the lineage to Kalman filtering (1960). Using them as deep sequence layers was developed in later work, including the Linear State Space Layer (LSSL) and the HiPPO framework, which derived special choices of `A` that let a state memorize history over long ranges.

**Long-range dependencies** are connections between positions far apart in a sequence. The S4 authors note that RNNs, CNNs and Transformers all have specialized variants for this, yet still struggle with sequences of roughly 10,000 steps or more.

The LSSL showed that with the right `A`, an SSM could handle long dependencies, but it was too expensive to use: the S4 paper describes its computation and memory requirements as prohibitive.

### S4's structured parameterization

**S4 (Structured State Space Sequence model)**, by Gu, Goel and Ré (ICLR 2022), made this practical. Its key idea is a new parameterization of `A`: the structured matrices from earlier theory are rewritten as a **low-rank correction plus a normal (well-behaved) matrix**. That form can be handled stably, and it reduces the heavy computation to a well-studied operation (a Cauchy kernel). The paper reports S4 as up to 30× faster than the LSSL with 400× less memory, while performing better.

You do not need the linear algebra. The takeaway: **structure in `A` is what makes an SSM computable**. Every later model in this article keeps `A` structured, and simplifies it over time.

### Two views of the same model

S4's SSM is **linear time-invariant (LTI)**: `Ā`, `B̄`, `C` are the same at every step. That gives two equivalent ways to compute it:

- **Recurrent view**: update the state one token at a time. Cheap and constant-memory at inference.
- **Convolutional view**: unroll the recurrence into a single global convolution kernel `K̄ = (C·B̄, C·Ā·B̄, C·Ā²·B̄, …)` and compute `y = x ∗ K̄` over the whole sequence at once. Parallel and efficient for training, when the whole input is known.

```text
Training  (whole sequence known):  y = x ∗ K̄      ← convolution, parallel
Inference (one token at a time):   h_t = Ā h_(t−1) + B̄ x_t   ← recurrence
```

> **[DIAGRAM 4 — S4 convolutional versus recurrent processing]**

```text
 CONVOLUTIONAL (training)                RECURRENT (inference)

 x1 x2 x3 x4 x5 x6                        x_t ─► [ h_(t−1) → h_t ] ─► y_t
 └────── kernel K̄ ──────┘                 (state in, state out, one step)
 slides over the whole sequence
 at once → y1 … y6 together
```

### What S4 achieved, with its qualifiers

From the S4 paper (benchmark settings are the paper's own):

- First model to solve the Path-X task of the Long Range Arena (sequence length 16,384), at about 88% accuracy.
- About 91% on sequential CIFAR-10 without data augmentation or auxiliary losses.
- On WikiText-103 language modeling, within roughly 0.8 perplexity of Transformers, setting the state of the art for attention-free models at the time.
- Because it can use its state at generation time, it generated pixels and tokens about 60× faster than standard autoregressive models on CIFAR-10 and WikiText-103. A later survey reads this as a large-batch *throughput* ratio, not a latency reduction.

> ⚠️ **The gap S4 left.** S4's strengths were mostly on continuous signals such as audio and images. The Mamba paper notes that such SSMs were less effective on discrete, information-dense data like text. Section 4 explains why.

---

## 4. Mamba: making SSMs selective

### The limitation of time-invariant SSMs

An LTI SSM applies the same transition `Ā` and write `B̄` to every token. It cannot treat a rare, important token differently from filler. From the recurrent view, its dynamics are fixed, so it cannot choose what to carry forward based on content.

The Mamba paper (Gu and Dao, 2023) demonstrates this with two synthetic tasks:

- **Selective Copying**: copy only the relevant tokens, which appear at varying positions, ignoring the filler. A fixed convolution kernel cannot handle varying spacing.
- **Induction Heads**: recall what followed an earlier occurrence of a pattern. This is a mechanism hypothesized to underlie in-context learning in LLMs.

The authors frame sequence modeling as **compressing context into a smaller state**. Attention does not compress (it keeps everything, hence the KV cache). A recurrent model has a finite state, so its quality depends on how well that state is used. Their proposed principle is **selectivity**: the ability to focus on or filter out inputs.

### The change: input-dependent parameters

Mamba makes several SSM parameters **functions of the current input** `x`:

```text
B  = s_B(x) = Linear_N(x)
C  = s_C(x) = Linear_N(x)
Δ  = softplus( parameter + s_Δ(x) ),   s_Δ(x) = Broadcast_D( Linear_1(x) )
```

`A` itself remains a learned parameter, but because `Ā = exp(Δ·A)` and `Δ` now depends on the input, the **state transition becomes input-dependent too**. The model is now **time-varying**: the same architecture treats each token differently depending on its content.

| Term | What it means here |
|---|---|
| **Input-dependent parameters** | `B`, `C` and `Δ` are computed from each token |
| **Selective propagation** | The model can let information pass through the state across many steps |
| **Selective forgetting** | The model can shrink the state (reset it) when a token warrants it |
| **Content-aware processing** | What is kept or dropped depends on what the token is, not only where it sits |

The Mamba-3 paper gives a compact interpretation of Δ: a larger Δ forgets the old state faster and weights the current token more strongly; a smaller Δ preserves the state with little contribution from the current token. The Mamba paper discusses the roles of Δ, `A`, `B` and `C` in its Section 3.5.

> **[DIAGRAM 5 — Mamba input-selective state updates]**

```text
            x_t ──► (linear projections) ──► Δ_t, B_t, C_t
                                               │
 h_(t−1) ──► [ decay by Ā_t = exp(Δ_t·A) ] ──► + [ write B̄_t · x_t ] ──► h_t ──C_t──► y_t

 large Δ_t: forget more, write the current token strongly
 small Δ_t: keep the state, largely ignore the current token
```

### A small illustrative example

> ⚠️ **Illustrative only.** These are hand-picked numbers with a one-dimensional state (N = 1), chosen to make the idea visible. They are **not** trained values and not Mamba's actual parameterization, where `Ā` and `B̄` are derived from Δ, `A` and `B`.

Inputs (one channel): `u = [0.2, 4.0, 0.3, 0.1, 0.2]`. Token 2 is the "important" one; the rest is filler.

**Fixed (LTI) dynamics**: `h_t = 0.8·h_(t−1) + 0.5·u_t` at every step.

**Selective dynamics**: the model picks `(a_t, b_t)` per token. For filler it keeps the state and writes little: `(0.98, 0.05)`. For the important token it forgets some and writes strongly: `(0.50, 1.00)`.

| t | input u_t | LTI state h_t | Selective (a_t, b_t) | Selective state h_t |
|---|---|---|---|---|
| 1 | 0.2 | 0.100 | (0.98, 0.05) | 0.010 |
| 2 | **4.0** | 2.080 | **(0.50, 1.00)** | 4.005 |
| 3 | 0.3 | 1.814 | (0.98, 0.05) | 3.940 |
| 4 | 0.1 | 1.501 | (0.98, 0.05) | 3.866 |
| 5 | 0.2 | 1.301 | (0.98, 0.05) | 3.799 |

By t = 5 the fixed model has let token 2 fade: its remaining contribution is `0.5 × 4.0 × 0.8³ = 1.024`, about 79% of the state, the rest being filler. The selective model preserves token 2's contribution at about 3.765, roughly 99% of its state.

What the example shows: **content decides what survives**. What it does not show: the selective state is still a lossy compression. If many important tokens arrived, they would have to share one fixed-size state.

### Limits to keep in mind

- Selectivity does **not** create unlimited or lossless memory. The state has fixed size, and writing new information can overwrite older information.
- The Mamba paper reports strong results (for example, Mamba-3B matching Transformers about twice its size on its evaluations, and solving the synthetic tasks with extrapolation past 1M tokens), but these are the authors' benchmarks at the scales they tested (language scaling studies up to 1B parameters, plus a 3B model).
- Retrieval remains the tension. The Mamba-2 paper notes that associative-recall and "phone-book lookup" tasks are hard for recurrent models because of finite state capacity. We return to this in Sections 6, 7 and 8.

---

## 5. How Mamba processes sequences efficiently

### Recurrence is cheap, but it was not free to compute

Making `B`, `C` and Δ depend on the input solved the content problem and created a systems problem. S4 relied on the convolutional view for fast training, and that view **requires the dynamics to be time-invariant**. Once parameters vary with the input, the convolution equivalence is gone and the model can only be computed as a recurrence (a *scan*).

A naive recurrent computation also has a memory problem. The state for every token, channel and state dimension has shape `(batch, length, d_inner, N)`, which is `N` times larger than the input and output. The paper gives the naive recurrent cost as `O(B·L·D·N)` FLOPs, versus `O(B·L·D·log L)` for convolution.

### Three classical techniques

The Mamba paper's **hardware-aware selective scan** combines three ideas:

1. **Parallel scan.** The recurrence looks sequential, but it can be reorganized. Each step is a tiny function `h ↦ a·h + b`. Two consecutive steps compose into another function of the same shape:

   ```text
   (a₂, b₂) ∘ (a₁, b₁) = (a₂·a₁,  a₂·b₁ + b₂)
   ```

   Because this combination is **associative**, a scan algorithm can combine pieces in a tree, and many steps run in parallel instead of one after another.
2. **Kernel fusion.** Do the discretization, the scan and the output projection in one GPU kernel, so intermediate values are not written to and read back from slow memory.
3. **Recomputation.** Do not store large intermediates for the backward pass; recompute them when needed.

The central trick is where the big expanded state lives. The fast on-chip memory (SRAM) is used for the `(B, L, D, N)` state, and **the expanded state is not materialized in the slower GPU main memory (HBM)**. Only inputs and outputs travel through HBM. The paper's introduction reports the implementation as up to 3× faster than previous methods on A100 GPUs. Its benchmark section reports the scan as 20–40× faster than a standard PyTorch scan implementation, and faster than FlashAttention-2 beyond sequence length 2K.

> **[DIAGRAM 6 — Selective scan and parallel computation]**

```text
 inputs (HBM) ──► load tiles ──► [ SRAM: discretize + scan + project ] ──► outputs (HBM)
                                      │
                                      └─ expanded (B,L,D,N) state lives here only

 scan, 8 tokens, tree combine (each box is a (a, b) pair):
   [1][2][3][4][5][6][7][8]
    └┬┘  └┬┘  └┬┘  └┬┘        level 1: combine pairs
     └───┬┘     └───┬┘        level 2: combine groups
         └────┬─────┘         level 3 … depth grows ~ log(length)
```

### Two different problems: training and decoding

| | Training / prefill-like processing | Autoregressive decoding |
|---|---|---|
| Input known? | Whole sequence | One new token at a time |
| Computation | Parallel scan over the sequence | One recurrence step: `h_t = Ā_t h_(t−1) + B̄_t x_t` |
| Memory carried | Large intermediates (handled by kernel design) | Fixed-size state |
| Per-step cost | n/a | Constant in sequence length (no KV cache) |

It is easy to blur these. The **recurrence** is the model's definition. The **scan** is an algorithm for computing the same recurrence in parallel when the whole sequence is available.

### Why hardware-aware implementation matters

The same math can be fast or slow depending on how it touches memory. The Mamba paper explicitly follows the spirit of FlashAttention: both are *IO-aware* and both exploit the GPU memory hierarchy.

> ⚠️ **FlashAttention and selective scan optimize different computations.** FlashAttention computes exact softmax attention in tiles, avoiding writing the `T × T` score matrix to HBM. Selective scan computes a linear recurrence, avoiding writing the expanded `(B, L, D, N)` state to HBM. They share a philosophy, not an algorithm, and neither makes the other unnecessary.

---

## 6. Attention vs state space models

### What changes with the mechanism

| Aspect | Full softmax attention | Selective SSM (e.g., Mamba) |
|---|---|---|
| **Information-processing mechanism** | Explicit pairwise token comparison; every past token remains addressable | State update: history is compressed into a fixed-size state |
| **Training computation** | Quadratic in length `T` | Linear in `T` |
| **Per-token decode computation** | Grows with context (attends to all cached tokens) | Constant in `T` (one recurrence step) |
| **Inference memory** | KV cache grows linearly with `T` | Recurrent state does not grow with `T` |
| **KV-cache requirement** | Yes (reduced by GQA/MQA, sliding windows, etc.) | None for SSM layers |
| **State storage** | Cache of all keys and values | `d_inner × N` numbers per layer, plus small convolution state in the Mamba block |
| **Long-context behavior** | Quality limited by training length and cost; memory grows | Memory flat; quality depends on how well the state compresses |
| **Content-based retrieval** | Strong: can look up an exact earlier token | Weaker by construction: must be retained in the state |
| **Parallel processing** | Highly parallel and matmul-friendly | Mamba-1: scan, needs custom kernels; Mamba-2: restructured around matmuls (Section 8) |
| **Hardware efficiency** | Mature kernels (FlashAttention, etc.) | Newer kernels; decode is memory-bound |

> ⚠️ **Read the table with care.**
> - "Attention" here means conventional full attention. Sliding-window attention, GQA, MQA and other variants change several rows.
> - "SSM" is a family. S4 is LTI; Mamba is selective; Mamba-2, Mamba-3 and other designs differ in structure.
> - Linear complexity is not zero memory. The state still takes memory (Section 9), and other runtime buffers still exist.
> - A **fixed-size state does not mean lossless retention of all historical tokens**. It is a trade of capacity for constant cost.

### A complexity table from the Mamba-2 paper

The SSD paper summarizes the asymptotics in its own notation (`T` = sequence length, `N` = state size / head dimension):

| | Attention | SSM / SSD |
|---|---|---|
| State size | `T` | `N` |
| Training FLOPs | `T²N` | `T N²` |
| Inference FLOPs (per generated token) | `T N` | `N²` |

Note the nuance: when `T` is small relative to `N`, attention's per-token cost is *smaller*. The SSM advantage appears as context grows. This is one reason theoretical complexity alone does not settle which is faster in a given deployment.

---

## 7. Why hybrid architectures emerged

If attention retrieves well and SSMs are cheap, an obvious question is whether to use both.

### What motivated it

The Jamba authors summarize the trade-off: Transformers hit limits at long context because the KV cache grows and each generated token touches the whole context, while recurrent models summarize context in a single state but struggle with long-distance relationships and, historically, with quality. Their approach mixes both layer types at a chosen ratio so memory, throughput and quality can be balanced.

They also report an experiment suggesting why attention is worth keeping. At 1.3B parameters and 250B training tokens, a pure Mamba model fell well behind a pure attention model on several tasks (for example IMDB: 48.8 vs 84.1) and often did not follow the required answer format. A hybrid matched or exceeded attention (IMDB: 90.9), even though only one layer in eight was attention. The authors hypothesize that in-context learning benefits from attention, and they found induction-head-like patterns in the hybrid's attention layers. Treat this as the authors' evidence and hypothesis, at their scales, not a universal law.

### Jamba

**Jamba** (AI21 Labs, 2024) is a hybrid decoder that interleaves **Transformer attention layers**, **Mamba layers** and **mixture-of-experts (MoE)** layers. (MoE replaces some feed-forward blocks with several expert networks, of which a router activates only a few per token, so total parameters can exceed active parameters.)

The released configuration:

| Item | Jamba (as released) |
|---|---|
| Structure | 4 Jamba blocks of 8 layers each (32 layers) |
| Attention : Mamba ratio | 1 : 7 (so 4 attention layers in total) |
| MoE | Every other layer, 16 experts, top-2 per token |
| Parameters | 52B total, 12B active |
| Context | Up to 256K tokens supported (trained to longer in experiments) |
| Positional information | None explicit; the authors found it not needed |
| Mamba layers | Mamba-1 style, with added normalization for stability at the largest scale |

> **[DIAGRAM 8 — Hybrid Transformer-Mamba architecture (Jamba block)]**

```text
 One Jamba block = 8 layers, ratio attention : Mamba = 1 : 7
 Each layer = (Attention or Mamba) → MLP, with MoE replacing the MLP in every other layer

   layer 1..8:  [ 1 attention layer + 7 Mamba layers, interleaved ]
   whole model: 4 such blocks   (exact in-block ordering: see Figure 1 of the Jamba paper)
```

> 📌 This placeholder deliberately shows only what the paper states (counts and ratios). For the exact layer order, use the paper's Figure 1 rather than a redrawn guess.

### Memory and throughput, with their conditions

**KV cache** (256K context, 16-bit), from the Jamba paper's Table 1:

| Model | KV cache |
|---|---|
| Llama-2 (7B-class row) | 128 GB |
| Mistral | 32 GB |
| Mixtral | 32 GB |
| Jamba | **4 GB** |

Only the 4 attention layers need a KV cache, which is why it is about 8× smaller than the comparison models. **Hybrids keep a KV cache for their attention layers.** They shrink it; they do not remove it. The Mamba layers add their own constant-size state.

**Throughput** (the paper cautions these are relative, not tuned-absolute, numbers):

- Single A100 80GB, int8 weights, 8K context, 512 output tokens, varying batch size: about **3× Mixtral's throughput**, partly because Jamba fits larger batches.
- A single batch on four A100s, no quantization: at 128K context, about **3× Mixtral**; at short contexts the models are similar.
- The released model is designed to fit on one 80GB GPU (int8 weights), including contexts above 128K tokens.

Do not generalize these to other hardware, models or serving stacks.

---

## 8. Mamba-2, state space duality and Mamba-3

### Mamba-2 and structured state space duality (SSD)

Mamba-1's scan was fast for a scan but did not use the matrix-multiplication units that GPUs are built for. **Mamba-2** (Dao and Gu, 2024) addresses this through **structured state space duality (SSD)**.

The core observation: writing an SSM's whole sequence transformation out as a matrix `M` (so that `y = M·x`) gives a special kind of **structured matrix** (a *semiseparable* matrix; its low-rank structure is what the recurrence exploits). Computing `y` can then be seen as different algorithms for multiplying by that matrix:

- the **linear (recurrent)** algorithm: cheap in length, but not matmul-shaped;
- the **quadratic (attention-like)** algorithm: materialize `M`, matmul-friendly but quadratic;
- a **block-decomposition** algorithm that uses the quadratic form inside small chunks and the recurrent form between chunks, aiming to get linear scaling and matmul-heavy work.

To make this work, the SSD layer restricts `A` to a **scalar times the identity** (simpler than Mamba's diagonal), and uses a larger head dimension (64 or 128 rather than 1). The paper presents this as giving up a little expressivity for large training-efficiency gains.

Reported results (the paper's own setups):

- The dedicated SSD implementation is **2–8× faster** than Mamba's optimized selective scan.
- It allows much larger states (8× or more, with minimal slowdown).
- Against FlashAttention-2, it crosses over at sequence length around 2K and is about 6× faster at 16K. This is a kernel-level comparison of the core layer.

> ⚠️ **SSD does not make SSMs identical to softmax attention.** The paper states the connection holds for particular classes: scalar-identity SSMs and a *structured masked attention* generalization of linear attention. The dual quadratic form drops the softmax and adds a data-dependent mask. The paper also notes that these connections relate only to certain flavors of attention. Standard softmax attention is not an SSM.

Mamba-2 also redesigned the block to be friendlier to tensor parallelism, and the same duality motivated an SSM version of grouped head patterns. For readers of Publication 04, it is the SSM analogue of thinking about head structure.

### Mamba-3

**Mamba-3** (Lahoti, Li, Chen, Wang et al., arXiv March 2026) is an "inference-first" update. It makes three changes on top of Mamba-2:

1. **A more expressive recurrence.** It replaces the heuristic discretization with a derived **exponential-trapezoidal** rule. The new recurrence uses three terms: the decayed previous state, the previous token's write, and the current token's write:

   ```text
   h_t = α_t·h_(t−1) + β_t·B_(t−1)·x_(t−1) + γ_t·B_t·x_t
   ```

   The authors show it behaves like a small data-dependent convolution inside the recurrence, and that together with learnable biases it can replace the short causal convolution used in many recurrent models.
2. **Complex-valued state updates.** Mamba-2's transitions use real, non-negative decay, which cannot represent rotation-like dynamics. Tasks such as tracking **parity** (is the number of ones odd or even?) need that kind of state tracking. Mamba-3 uses a complex-valued state and shows this is equivalent to applying **data-dependent rotary embeddings**, so it can be implemented efficiently. In the paper's synthetic tests, Mamba-3 solves parity and modular-arithmetic tasks that Mamba-2 does not.
3. **Multi-input, multi-output (MIMO).** Mamba-style decoding is *memory-bound*: the paper estimates about 2.5 operations per byte for a single decode step, versus about 295 per byte for a bfloat16 matrix multiplication on an H100 SXM5, so the compute units sit idle. MIMO increases the rank of the state update (`R` inputs and outputs per step), adding useful computation to a step that was waiting on memory, **without increasing the state size**. At rank 4, the authors report up to 4× more decode FLOPs than Mamba-2 at the same state size with similar wall-clock decode latency in their kernels.

**Reported results, with their conditions:**

- 1.5B-parameter models trained on 100B FineWeb-Edu tokens (paper's Table 3, average downstream accuracy): Transformer 55.4, Gated DeltaNet 55.8, Mamba-2 55.7, Mamba-3 SISO 56.4, Mamba-3 MIMO 57.6. That is +0.6 for SISO over Gated DeltaNet (the strongest baseline), and +1.2 for MIMO over SISO. Differences of this size are small, and the paper reports no confidence intervals in the table we read.
- State-size experiments (440M parameters, 2× Chinchilla-optimal tokens): MIMO with state size 64 matches Mamba-2's perplexity at state size 128.
- MIMO is not free: the paper says its MIMO kernels incur about a 2× training slowdown at rank 4, and a moderate prefill overhead (Table 7: 19.44 s vs 16.22 s at 16,384 tokens for SISO). In decode, Table 6 (H100, batch 128, kernel latency) shows MIMO R=4 at 0.179 ms vs 0.156 ms for SISO in BF16 at d_state=128.

> ⚠️ **Retrieval is still the weak spot.** The Mamba-3 paper says its Transformer baseline retrieves substantially better, notes that Mamba-3 struggles on some information-extraction tasks from semi-structured or unstructured data, and predicts that linear layers will mostly be used inside hybrids, tested with a 5:1 linear-to-attention ratio.

> **[DIAGRAM 9 — S4 → Mamba → Mamba-2 → Mamba-3 progression]**

| | S4 | Mamba | Mamba-2 | Mamba-3 |
|---|---|---|---|---|
| Time behavior | LTI (fixed) | Selective (input-dependent) | Selective | Selective |
| Structure of `A` (per Mamba-3 paper) | Complex, normal-plus-low-rank | Diagonal, real | Scalar × identity | Complex (via data-dependent RoPE) |
| Main computational idea | Convolution (train) / recurrence (infer) | Hardware-aware selective scan | SSD: matmul-friendly chunked algorithm | Richer recurrence + MIMO for decode |
| Main change | Makes SSMs practical | Content-aware state updates | Training speed, larger states | Inference efficiency and expressivity |

---

## 9. What this means for LLM inference

### The accounting changes, it does not disappear

For a conventional attention model, the memory budget from earlier publications is:

```text
M_total = M_weights + M_kv + M_compute + M_graph + M_other
```

A model with SSM layers adds a recurrent-state term:

```text
M_total = M_weights + M_kv + M_ssm + M_compute + M_graph + M_other
M_ssm   = Σ over SSM layers ( d_inner × N × bytes )     per sequence
```

> **Illustrative example (hypothetical, not any released model).** An all-SSM stack with 32 layers, `d_inner = 8,192` (an expansion factor of 2 on a 4,096-wide model, as in the public Mamba example defaults), `N = 16`, and 2 bytes per element:
> `32 × 8,192 × 16 × 2 = 8,388,608 bytes = 8 MiB per sequence`.
> That equals the KV cache of only **64 tokens** of the Section 1 example, and it stays 8 MiB at any context length. Real implementations also keep convolution state and may hold the state in higher precision, so treat this as a floor, not a measurement.

> **[DIAGRAM 7 — KV-cache growth versus recurrent state storage]**

```text
 memory per sequence
   ▲                                   ╱  attention KV cache: grows linearly with context
   │                               ╱
   │                           ╱
   │                       ╱
   │ ──────────────────────────────────  SSM state: constant (d_inner × N × bytes per layer)
   │          hybrid: small KV slope (few attention layers) + constant SSM state
   └──────────────────────────────────────► context length
```

Two lessons: the saving is real and increasingly dramatic as context grows, **and** it is a constant, not zero. In a hybrid, you pay both terms: a smaller KV cache for the attention layers and a fixed state for the rest.

### Why batch size is part of the story

The Mamba paper attributes much of its inference-throughput advantage to this: without a KV cache, it can run at much larger batch sizes. It reports about 4–5× higher inference throughput than a similarly sized Transformer (its Figure 12 caption says 5×). This is a throughput claim under the paper's benchmark setup, not a latency claim for a single user. The hardware, prompt length and batch sizes of that benchmark were not independently verified for this article; check the paper's Section 4.5 and appendix before quoting the setup. Jamba's throughput gain comes partly from the same effect: it fits larger batches.

### Prefill and decode

- **Prefill.** An SSM layer processes the whole prompt using a parallel algorithm (a scan, or Mamba-2's chunked matmul approach) and leaves behind a final state, rather than a per-token cache.
- **Decode.** Each generated token is one recurrence step against a fixed-size state. But a single step does little arithmetic per byte moved, so decode stays **memory-bound**, which is exactly what Mamba-3's MIMO design targets.

### Engineering implications (reasoning, not claims from the papers)

These follow from the structure of the recurrence. They are inferences to check against your inference engine, not findings reported in the five papers:

- **Prefix reuse is different.** A KV cache can be reused for any prefix of a cached sequence. A recurrent state summarizes everything so far, so reusing a prefix requires having saved the state *at that exact prefix boundary*.
- **Allocation is simpler per sequence but still real.** Fixed-size state slots avoid growing allocations for SSM layers, but hybrids still need paged or reserved KV memory for their attention layers.

### Theoretical efficiency is not measured throughput

Three pieces of evidence from the papers themselves:

1. **Short contexts.** The Jamba paper reports that at short contexts the compared models have similar throughput. The SSD paper's complexity table shows attention's per-token decode FLOPs can be lower when `T` is small.
2. **Hardware fit.** Mamba-3 argues that sub-quadratic models' decode kernels were developed from a training perspective and leave much of the hardware idle (low arithmetic intensity), even though their FLOP counts are low.
3. **Measured end-to-end tables.** In the Mamba-3 paper's Table 7 (wall-clock seconds, batch size 128, single H100 SXM 80GB, 1.5B-class models, equal numbers of prefilled and decoded tokens), prefill for the recurrent models is *slower* than the vLLM Llama-3.2-1B baseline at every listed length (for example, 16.22 s vs 12.17 s at 16,384 tokens). The combined prefill-plus-decode time at 16,384 tokens is about 6.9× lower for Mamba-3 SISO (140.61 s vs 976.50 s). At 512 tokens the two are nearly equal (4.39 s vs 4.45 s). Caveat from the paper's Appendix G: the vLLM figure at 16,384 tokens was measured at batch size 16 and scaled by 8 to approximate batch size 128, so that comparison is an estimate. The right conclusion is not "SSMs win". The benefit depends on length, phase, batch size and kernel quality, and these numbers belong to one paper's setup.

### Quality and retrieval must be measured too

Speed and memory are only half of an evaluation. For any model you consider deploying, test retrieval-style workloads (needle-in-a-haystack, multi-key lookup, extraction from long documents), instruction-format following and your own task mix. The papers consistently show the same pattern: recurrent layers close the quality gap on language modeling, while exact recall of arbitrary earlier content remains where attention helps most, which is why hybrids exist.

### The summary

Efficient sequence modeling is not simply about replacing attention. It is about choosing **how information is represented** (explicit cache or compressed state), **retained** (all tokens or selected content), **retrieved** (lookup or recall from state) and **processed** (which kernels, which phase, which memory level) under real hardware constraints. Architecture, memory management and hardware execution have to be considered together.

---

## 10. Sources and benchmark attribution

### Primary sources

1. Gu, Goel, Ré. *Efficiently Modeling Long Sequences with Structured State Spaces* (S4). ICLR 2022. <https://arxiv.org/abs/2111.00396>
2. Gu, Dao. *Mamba: Linear-Time Sequence Modeling with Selective State Spaces*. 2023. <https://arxiv.org/abs/2312.00752>
3. Dao, Gu. *Transformers are SSMs: Generalized Models and Efficient Algorithms Through Structured State Space Duality* (Mamba-2 / SSD). ICML 2024. <https://arxiv.org/abs/2405.21060>
4. Lieber et al. (AI21 Labs). *Jamba: A Hybrid Transformer-Mamba Language Model*. 2024. <https://arxiv.org/abs/2403.19887>
5. Lahoti, Li, Chen, Wang, Bick, Kolter, Dao, Gu. *Mamba-3: Improved Sequence Modeling using State Space Principles*. 2026. <https://arxiv.org/abs/2603.15569>

### Where each benchmark number comes from

| Claim | Source | Conditions as reported |
|---|---|---|
| S4 up to 30× faster, 400× less memory than LSSL | S4 | Comparison to LSSL, paper's setup |
| S4 ~60× faster generation | S4 | CIFAR-10 and WikiText-103; a throughput comparison |
| Selective scan up to 3× faster than prior methods on A100; 20–40× vs standard PyTorch scan | Mamba | Intro and Section 4.5, paper's implementation comparison |
| ~4–5× inference throughput vs similar-size Transformer (5× in Fig. 12 caption) | Mamba | Large-batch benchmark; hardware, prompt and batch details **not verified here** |
| SSD 2–8× faster than Mamba's selective scan; ~6× faster than FlashAttention-2 at 16K | Mamba-2 | Core-layer kernel benchmarks, paper's hardware |
| KV cache 4 GB at 256K (16-bit) | Jamba | Table 1 comparison with Llama-2, Mistral, Mixtral |
| ~3× throughput vs Mixtral | Jamba | A100 setups described in Section 7; relative, unoptimized |
| +0.6 (SISO) / +1.8 (MIMO) points vs Gated DeltaNet; MIMO-64 ≈ Mamba-2-128 perplexity | Mamba-3 | 1.5B and 440M models, FineWeb-Edu, paper's training recipe |
| Latency table (e.g., 140.61 s vs 976.50 s at 16,384 tokens) | Mamba-3 | Table 7, H100 SXM, batch 128, seconds; vLLM at 16,384 scaled from batch 16 |
| 2.5 vs ~295 ops/byte decode arithmetic intensity | Mamba-3 | Single decode step; H100 SXM5 reference |

All hypothetical numbers in this article (Sections 1, 4 and 9) are illustrative calculations, not measurements of any model.

---

*Next in the series: LinkedIn and X adaptations will follow after this canonical article is accepted.*
