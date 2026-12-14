# Speculative Decoding and Faster Token Generation: How AI Models Generate Multiple Tokens More Efficiently

*Understanding draft models, parallel verification, acceptance rates and the engineering behind faster autoregressive inference.*

**AI, LLMs & Neural Networks: Transformers and Inference · Publication 10 of 10**

> **Evidence labels used in this article.**
> **VERIFIED**: checked against a primary source (paper, official documentation or source code).
> **MEASURED**: observed by running software. Each measurement says who ran it and on what.
> **CALCULATED**: arithmetic from stated inputs, so you can redo it.
> **REPORTED**: a result published by its authors, not reproduced here.
> **HYPOTHESIS**: a reasonable expectation, not confirmed.
> **UNKNOWN / UNRESOLVED**: the evidence does not settle it.
>
> **About the measurements made for this article.** They were run on a 2-vCPU cloud machine with no GPU, using llama.cpp commit `5e2a182` (13 December 2026), **synthetic** (random) model weights and llama.cpp's *synthetic acceptance* mode, in which the accept/reject decisions are dictated by a setting. The text they generate is meaningless. They show how **time** responds to draft length and acceptance on that machine. They say nothing about real acceptance rates, output quality or GPU speed.

---

A language model writes one token at a time. Each token depends on the ones before it, so token 50 cannot be chosen until token 49 exists.

Yet modern inference servers can often emit two, three or five tokens for each pass of the large model, and in the standard form of the method the output follows exactly the same probability distribution as before.

The trick is to separate two jobs that ordinary generation does together: **guessing** what comes next and **checking** the guess. Guessing can be done cheaply. Checking several guesses at once often costs little more than producing one token. This is **speculative decoding** ([Leviathan et al.](https://arxiv.org/abs/2211.17192); [Chen et al.](https://arxiv.org/abs/2302.01318)).

"Often" matters. In the experiment in Section 09, the same technique ran anywhere from **2.4 times faster** to **half the speed** of ordinary decoding. This article explains why.

---

## 01. The Sequential Problem: Why LLMs Generate One Token at a Time

A model does not work on words. It works on **tokens**, pieces of text that may be a word, part of a word or punctuation. Given the tokens so far, it produces a probability for every token in its vocabulary. One is chosen, appended, and the process repeats. This is **autoregressive** generation.

In probability terms, the chance of a whole sequence is a product of one-step chances:

```
P(x₁, x₂, …, xₙ) = ∏ᵢ P(xᵢ | x₁, …, xᵢ₋₁)

xᵢ              the token at position i
P(xᵢ | …)       the probability of that token, given all earlier tokens
∏ᵢ              multiply over every position i
```

Read it aloud: *the probability of the first token, times the probability of the second given the first, times the probability of the third given the first two, and so on.*

Each factor is conditioned on the tokens to its left. To compute the distribution for position 4, the model needs to know what token 3 **is**, not merely that there will be one.

![Autoregressive generation: sequential token-by-token dependency](p10-fig1-autoregressive.jpg)

*Figure 1. Autoregressive generation. Each new token is an input to the next step, so the steps form a chain.*

Publication 02 separated two phases:

- **Prefill** processes the prompt. All its tokens are already known, so they are processed in parallel.
- **Decode** produces new tokens. Each is unknown until the previous step finishes, so one request advances one token per step.

Publication 07 showed why decode is awkward for a GPU. In a dense model, a single-request step reads essentially all the weights, plus the relevant KV cache, to produce **one** token. The arithmetic units spend much of their time waiting for memory. Prefill reads the same weights once and applies them to hundreds of tokens.

So the question becomes: **can decode borrow prefill's parallelism?** It can, if we have candidate tokens to process before we know they are right.

---

## 02. The Core Idea Behind Speculative Decoding

One round of speculative decoding has four steps:

1. A fast **draft** mechanism proposes `k` tokens.
2. The **target** model (the one whose behaviour you want) processes all of them in one forward pass.
3. Moving left to right, each proposal is **accepted** or **rejected**.
4. At the first rejection, a **correction** token is taken from a distribution computed from the target (and draft) probabilities. Everything after it is discarded.

If all `k` proposals are accepted, the same pass has already computed the target's distribution for the *next* position, so one more token is sampled for free. This is often called the **bonus token**.

Every round therefore produces between **1 and k + 1** tokens. It never produces zero.

### A worked round (illustrative numbers, not real model output)

Suppose the text so far is `The cache stores` and the draft proposes three tokens. `q` is the probability the draft gave its own proposal; `p` is the probability the target gives the same token in the same context. A random number `u` between 0 and 1 decides.

| Position | Draft proposes | q (draft) | p (target) | Accept probability min(1, p/q) | u | Result |
|---|---|---|---|---|---|---|
| 1 | ` keys` | 0.70 | 0.80 | 1.00 | 0.52 | **Accepted** |
| 2 | ` and` | 0.60 | 0.45 | 0.75 | 0.31 | **Accepted** |
| 3 | ` indexes` | 0.50 | 0.10 | 0.20 | 0.64 | **Rejected** |

The system keeps ` keys and` and draws a correction for position 3, perhaps ` values`. The round emits **three tokens** for one target pass. Ordinary decoding would have needed three passes.

![Conventional autoregressive decoding vs. speculative decoding](p10-fig2-conventional-vs-speculative.jpg)

*Figure 2. Conventional decoding runs the target once per token. Speculative decoding drafts several tokens and verifies them in one target pass.*

Autoregression has not been removed. The target still defines each position's probabilities conditioned on everything to its left. What has changed is that the system **guesses the conditions in advance** and throws away the work that rested on a wrong guess.

---

## 03. Draft Models and Target Models

### The two roles

| | Draft | Target |
|---|---|---|
| Job | Propose | Judge, and correct |
| Wants to be | Cheap **and** similar to the target | Unchanged |
| Runs per round | Up to `k` small sequential steps (classic design) | One pass over `k + 1` positions |
| Affects output distribution? | No, under exact verification | Yes, it defines it |

The classic draft is a smaller language model. It is still autoregressive: it guesses token 1, then uses that guess to guess token 2. Its steps are sequential too, just much cheaper.

In Chen et al.'s setup, a 4-billion-parameter draft took about 1.8 ms per token and the 70-billion-parameter target (Chinchilla) about 14.1 ms, both on 16 TPU v4 chips (**REPORTED**).

### Smaller is not automatically better

Two properties matter and they pull against each other:

- **Cost.** Time to draft, relative to a target step.
- **Agreement.** How close the draft's probabilities are to the target's.

A tiny draft that is usually wrong wastes a round's work. A large, accurate draft can cost as much as it saves. The Transformers and llama.cpp documentation both describe the draft as a *much smaller* model, but size alone does not tell you agreement. A draft from the same model family, trained on similar data with the same **tokenizer**, is the usual starting point. (Hugging Face's *universal assisted decoding* allows different tokenizers, at the cost of re-encoding candidates. **VERIFIED**, Transformers docs.)

### What the draft costs in memory

The draft needs its own weights and, usually, its own KV cache.

**CALCULATED**, for the Llama 3.1 8B target with a Llama 3.2 1B draft (a pair used in the Transformers documentation), everything at FP16:

| | Target (8B) | Draft (1B) |
|---|---|---|
| Weights | 16.1 GB (15.0 GiB) | about 2.5 GB (2.3 GiB) |
| KV cache per token | 128 KiB | 32 KiB |
| KV cache, 8,192 tokens | 1.0 GiB | 0.25 GiB |

The draft adds about 2.55 GiB here, roughly 16% on top of the target's weights and cache. Workspace buffers come on top and are not estimated.

### Where to put the draft

- **Same GPU:** simple, no transfers, but the two models share memory, bandwidth and compute.
- **Separate device:** no contention for compute, but candidates (and for some designs, hidden states) must be moved, and one device may idle while the other works.

llama.cpp exposes both choices (`--spec-draft-device`, `--spec-draft-ngl`; **VERIFIED**).

![Draft and target model architecture with separate KV caches](p10-fig3-draft-target-architecture.jpg)

*Figure 3. The draft and target share the input context but keep separate KV caches in the classic two-model design. Some designs share target state with the drafter (Section 08).*

---

## 04. Parallel Verification: Where the Acceleration Comes From

### One pass, several predictions

A transformer processing a sequence computes a next-token distribution at **every** position, not only the last. **Causal attention** ensures position `i` can see positions up to `i` and nothing later.

So if the target processes the last committed token `c` followed by drafts `d₁ d₂ d₃`, one pass yields:

| Output at position of | Can see | Is the target's distribution for |
|---|---|---|
| `c` | context, `c` | draft token `d₁` |
| `d₁` | context, `c`, `d₁` | draft token `d₂` |
| `d₂` | context, `c`, `d₁`, `d₂` | draft token `d₃` |
| `d₃` | context, `c`, `d₁`, `d₂`, `d₃` | the bonus token |

![Parallel verification in speculative decoding using causal masking](p10-fig4-parallel-verification.jpg)

*Figure 4. Parallel verification. The causal mask gives each position exactly the history it would have had in sequential decoding.*

This is **not** predicting four unrelated future tokens. Each distribution is *conditional on the drafts before it being correct*. The third distribution assumes `d₁` and `d₂`. If `d₂` is rejected, the distributions after it describe a sentence that will never exist, and they are discarded.

### Why this is cheaper, and when it is not

The pass resembles a very small prefill. The weights are read once and reused for `k + 1` positions. Leviathan et al. make the point directly: in their model, accesses to the target's weights and KV cache fall by the same factor that tokens-per-round rises, even though **total arithmetic goes up** because rejected work is wasted.

While `k + 1` is small and the step is limited by memory bandwidth, the extra positions are nearly free. They stop being free when:

- the added arithmetic reaches the compute limit,
- many requests are batched, so `batch × (k + 1)` positions must be verified,
- output-layer work grows: verification needs vocabulary-sized scores at every drafted position, not just the last, or
- the hardware and kernels handle this small, oddly shaped batch poorly.

### Cleaning up after a rejection

The target pass wrote KV entries for all drafted positions. Entries for rejected ones must be removed, a **rollback** (Publication 03). The draft's cache must be rolled back too, or brought up to date after a fully accepted draft. For recurrent or hybrid models (Publication 06), state cannot simply be truncated; Transformers handles this by saving enough past recurrent state to restore it (**VERIFIED**).

---

## 05. Acceptance Rates and Rejection Sampling

This is the part that makes speculative decoding more than "use a small model and hope".

### The acceptance rule

```
p(x)   target probability of token x in this context
q(x)   draft probability of token x in this context

Draft samples x from q.

α(x) = min(1, p(x) / q(x))        probability of accepting x
```

> **Notation warning.** This article uses `p` = target and `q` = draft, as Leviathan et al. and the Transformers source code do. Chen et al. use the letters the **other way round** (`q` = target, `p` = draft). Check the convention before copying a formula.

- If the target likes the token **at least as much** as the draft did (`p ≥ q`), accept it.
- If the draft was **over-confident** (`p < q`), accept with probability `p/q`. A token the draft proposed with probability 0.5, to which the target gives 0.1, survives one time in five.

### The correction

After a rejection you cannot simply sample from `p`. Some tokens were already over-served by the accepted route. The correction is drawn from the **residual**, what the target still wants that the draft did not deliver:

```
r(x) = max(0, p(x) − q(x)) / Z

Z = Σₓ max(0, p(x) − q(x))        normaliser, so that r sums to 1
```

### Why the result is exactly p

Add the two ways token `x` can be emitted at a position:

```
accepted:     q(x) × min(1, p(x)/q(x))      = min(p(x), q(x))
corrected:    P(rejection) × r(x)           = max(0, p(x) − q(x))

P(rejection) = 1 − Σ min(p, q) = Z

total:        min(p, q) + max(0, p − q)     = p(x)
```

The draft has vanished from the answer. It affects **how often** you accept, never **what** you get.

### A check by simulation

Take a four-token vocabulary with `p = (0.50, 0.30, 0.15, 0.05)` and a deliberately poor draft `q = (0.20, 0.60, 0.05, 0.15)`. **MEASURED** (this article, 2,000,000 simulated draws):

| Procedure | Token A | Token B | Token C | Token D |
|---|---|---|---|---|
| Target `p` (what we want) | 0.500 | 0.300 | 0.150 | 0.050 |
| Accept rule + residual correction | 0.500 | 0.300 | 0.150 | 0.050 |
| Accept rule, but resample from `p` on rejection | 0.400 | 0.420 | 0.110 | 0.070 |
| Heuristic: keep the draft if it is in the target's top 2, else take the target's top token | 0.400 | 0.600 | 0.000 | 0.000 |

The obvious shortcut (third row) is wrong: it leans towards the draft's favourite. The heuristic is worse.

### Three different things called "acceptance"

| Quantity | Meaning |
|---|---|
| `α(x)` | Chance of accepting **one particular proposed token** |
| `β = Σₓ min(p(x), q(x))` | Chance of accepting at a position, averaged over what the draft might propose. Here 0.60 |
| Observed acceptance rate | Accepted draft tokens ÷ drafted tokens, over a whole run. It depends on `k` |

`β` equals `1 − TV(p, q)`, where TV is the **total variation distance** between the two distributions (**VERIFIED**, Leviathan et al.). Identical distributions give `β = 1`.

### Greedy drafts and greedy targets

Many engines let the draft take its single most likely token `d` rather than sample. Then `q(d) = 1` and the rule becomes: **accept with probability p(d)**. vLLM's default (`draft_sample_method = greedy`) works this way for random requests (**VERIFIED**).

llama.cpp's default implements the same thing neatly: sample from the target, and accept while the sample **equals** the draft token. A match happens with probability `p(d)`; a mismatch is automatically a sample from the residual (**VERIFIED**, `common/sampling.cpp`). In the simulation above, this gave 0.500, 0.300, 0.149, 0.050.

If the target itself is greedy (temperature 0), the test is simply: does the target's top token equal the draft token?

### What "exact" does and does not promise

- It means the **same probability distribution**, not the same text on every random run.
- It is exact relative to **the target you are serving**. A quantized target (Publication 09) defines a different `p` from the original.
- A quantized **draft** does not change the output, only the acceptance rate, provided `q` in the formula is the distribution actually sampled.
- Floating-point results can differ between a one-token pass and a multi-token pass, so even greedy outputs can occasionally diverge (**VERIFIED**, vLLM documentation).

Some methods deliberately give up exactness for more acceptances:

| Method | What it relaxes |
|---|---|
| Medusa "typical acceptance" | Accepts tokens that pass a plausibility threshold, not the target distribution ([Cai et al.](https://arxiv.org/abs/2401.10774)) |
| vLLM `fly` verifier | Defers some rejections; documented as lossy |
| Transformers `assistant_ensemble_weight` | Verifies against a blend of target and draft |

> **Warning.** "Speculative decoding" alone does not tell you whether the output distribution is preserved. Check the verification method and its settings.

![Acceptance and rejection flow in speculative decoding with residual sampling](p10-fig5-acceptance-rejection.jpg)

*Figure 5. Acceptance and rejection (illustrative). Two drafts are accepted and the third is rejected and replaced. In a longer draft, everything after a rejection would be discarded.*

---

## 06. How Many Tokens Should the Draft Model Propose?

### Longer drafts, longer odds

Suppose, **as a simplification**, every position is accepted independently with the same probability `a`. Then:

```
P(all k drafts accepted) ≈ aᵏ
```

| a \ k | 1 | 3 | 5 | 8 |
|---|---|---|---|---|
| 0.9 | 0.90 | 0.73 | 0.59 | 0.43 |
| 0.8 | 0.80 | 0.51 | 0.33 | 0.17 |
| 0.5 | 0.50 | 0.13 | 0.03 | 0.004 |

Real positions are **not** independent or identical. Boilerplate and repeated code are easy; a name or a number can be hard. Mixing easy and hard passages changes the answer: if half of all rounds have `a = 0.95` and half `a = 0.45`, the average is 0.70, yet `P(all 8)` is **0.33**, not `0.7⁸ = 0.06` (**CALCULATED**). Use `aᵏ` for intuition, not prediction.

### Expected accepted tokens

Let `N` be the number of draft tokens accepted in a round. Because acceptance stops at the first rejection:

```
E[N] = Σᵢ₌₁ᵏ P(N ≥ i)            "add up the chance of getting at least 1, at least 2, …"

tokens per round = E[N] + 1        the +1 is the correction or the bonus token

with constant independent a:
tokens per round = (1 − aᵏ⁺¹) / (1 − a)
```

For `a = 0.8, k = 4`: `E[N] = 0.8 + 0.64 + 0.512 + 0.41 = 2.36`, so **3.36 tokens per round**.

Note the ceiling: however long the draft, this model never exceeds `1 / (1 − a)` tokens per round. At `a = 0.5` that is 2.

### The cost side

```
T₁        time of one ordinary target step
T_draft   time to draft k tokens
T_verify  time of the target pass over k + 1 positions
T_other   sampling, rollback, scheduling, transfers

R = (T_draft + T_verify + T_other) / T₁      cost of one round, in ordinary steps

Speedup ≈ tokens per round / R
```

**Speculation helps only if tokens per round exceeds R.** That one line is the most useful thing in this article.

Leviathan et al. assume verification costs about one ordinary step and each draft token costs a fraction `c` of one. Then `R = 1 + k·c`, and:

```
Speedup ≈ (1 − aᵏ⁺¹) / ( (1 − a) × (1 + k·c) )
```

**CALCULATED** from this formula:

| a | c | k=1 | k=3 | k=5 | k=7 | k=10 |
|---|---|---|---|---|---|---|
| 0.2 | 0.05 | 1.14 | 1.09 | 1.00 | 0.93 | 0.83 |
| 0.5 | 0.05 | 1.43 | 1.63 | 1.57 | 1.48 | 1.33 |
| 0.8 | 0.05 | 1.71 | 2.57 | 2.95 | 3.08 | 3.05 |
| 0.9 | 0.05 | 1.81 | 2.99 | 3.75 | 4.22 | 4.57 |
| 0.5 | 0.20 | 1.25 | 1.17 | 0.98 | 0.83 | 0.67 |
| 0.8 | 0.20 | 1.50 | 1.84 | 1.84 | 1.73 | 1.52 |

The best `k` moves with acceptance and draft cost. Past it, extra drafting buys less than it costs. These are **optimistic**: they ignore the growth of `T_verify` with `k`.

### Real data shows the same shape

**REPORTED** ([Red Hat](https://developers.redhat.com/articles/2026/04/16/performance-improvements-speculative-decoding-vllm-gpt-oss): gpt-oss-120b, EAGLE-3 draft, vLLM 0.13.0, H200, ShareGPT, geometric mean over concurrency 1–200):

| Draft tokens k | Acceptance rate | Tokens per round | Output tokens/s |
|---|---|---|---|
| 2 | 45.4% | 1.91 | 1,160.6 |
| 3 | 35.6% | 2.07 | **1,171.7** |
| 4 | 28.3% | 2.13 | 1,078.4 |

Going from 3 to 4 drafts still added slightly more tokens per round (2.07 → 2.13), yet throughput **fell**. Note that the columns agree with each other: `tokens per round = 1 + k × acceptance rate` (for `k = 4`: `1 + 4 × 0.283 = 2.13`).

![Speculation width trade-off and optimization curve](p10-fig6-speculation-width.jpg)

*Figure 6. Speculation width. A longer draft can win more tokens per round, but each extra position is less likely to be reached and still has to be paid for.*

### Adjusting the length at run time

| Engine | Mechanism (**VERIFIED** in documentation or source) |
|---|---|
| Transformers | Stops drafting when the draft's confidence falls below `assistant_confidence_threshold` (default 0.4); optional heuristic schedule. Default maximum `num_assistant_tokens` is 20 |
| vLLM | A table of `k` per batch-size range, which can set `k = 0` at high load; separate *adaptive verification* |
| SGLang | Adaptive draft steps for EAGLE/EAGLE-3 based on recent acceptance, tracked per batch-size range |
| llama.cpp | Maximum and minimum draft length, and a minimum-probability cut-off (`--spec-draft-n-max` default 3) |

---

## 07. Hardware and Memory Considerations

### Why it can help

For one request on a memory-bound GPU, an ordinary step moves gigabytes to produce one token. If verification reads roughly the same bytes and yields three tokens, the expensive traffic per token drops to about a third. This connects directly to the roofline view in Publication 07: reusing each weight across more positions raises **arithmetic intensity**.

### Why it might not

| Problem | What happens |
|---|---|
| Draft too expensive | `T_draft` eats the saving |
| Poor acceptance | Many positions verified, few kept |
| Draft and target share a GPU | They compete for memory, bandwidth and compute |
| Verification is compute-bound | `T_verify` grows with `k` |
| Memory is tight | Draft weights and cache leave less room for target KV, so fewer concurrent requests |
| Target already well batched | Weights are already shared across many requests |

Quantization (Publication 09) interacts with this. A quantized draft is cheaper and smaller. A quantized target makes each ordinary step faster, which can raise the draft's **relative** cost. SGLang lets the draft's quantization be set separately (**VERIFIED**).

### Speculation and continuous batching

Publication 08 described a scheduler that refills the batch every step. Speculation changes what it schedules:

- Each running request now contributes up to `k + 1` positions per step, not one.
- Requests finish different numbers of tokens per step.
- KV blocks must be reserved for drafts and released on rejection.
- Draft KV and target KV compete for the same memory.

With 1 user, spare capacity is plentiful and verification is cheap. With hundreds, the GPU may already be doing enough work per weight read that extra speculative positions displace real ones. vLLM's documentation frames speculative decoding as a way to cut inter-token latency under **medium-to-low request rates, memory-bound** workloads, and notes that `batch × k` growth can make it slow decoding down (**VERIFIED**).

### But "only for single users" is too strong

| Evidence (**REPORTED**) | Finding |
|---|---|
| [EAGLE-3 paper](https://arxiv.org/abs/2503.01840), SGLang 0.4.4, H100, Llama 3.1 8B, MT-Bench | EAGLE fell **below** baseline at batch 24 and above (0.88×–0.99×). EAGLE-3 stayed above it up to batch 64 (1.32×–1.82×) |
| [Tomas Ruiz's vLLM contribution study](https://tomasruizt.github.io/posts/06_vllm-spec-decode/index.html), H100, Qwen3-32B and Llama 3.3 70B, greedy | Speedups peaked at concurrency 1–4; at 128+ speculation was slower than ordinary decoding |
| [MagicDec](https://arxiv.org/abs/2408.11049) | For long contexts, with a sparse draft KV cache, up to 2.51× at batch sizes 32–256 (Llama 3.1 8B) |

The crossover depends on the drafting method, context length, engine and hardware. There is no universal concurrency threshold.

> **Important.** Speculative decoding does not reduce memory consumption in general, and it does not necessarily raise GPU utilization. What it can reduce is the number of target passes, and with it the bytes read **per output token**.

---

## 08. Practical Speculative Decoding Implementations

### Ways to make proposals

| Family | How it proposes | Separate model? |
|---|---|---|
| **Draft model** | A small language model drafts token by token | Yes |
| **N-gram / prompt lookup / suffix** | Copies what followed a matching phrase in the prompt or history | No |
| **Early exit (self-speculative)** | Intermediate layers of the target draft | No (needs a model trained for it) |
| **Extra heads ([Medusa](https://arxiv.org/abs/2401.10774))** | Extra output heads predict several positions ahead | Small add-on |
| **Multi-token prediction (MTP)** | Prediction modules trained with the model | Varies |
| **EAGLE family** | A very small draft that also reads the target's hidden states | Small add-on, trained per target |
| **Block drafting ([DFlash](https://arxiv.org/abs/2602.06036))** | Produces a whole block of drafts in one pass | Yes, trained per target |

The idea of predicting a block and keeping the verified prefix goes back to [Stern et al., 2018](https://arxiv.org/abs/1811.03115).

**Tree speculation** proposes several branches at each position, for example both ` and` and ` or`, and verifies the whole tree in one pass with a mask that lets each node see only its own ancestors ([SpecInfer](https://arxiv.org/abs/2305.09781); EAGLE). More paths raise the chance that one survives, at the cost of more positions to verify. [EAGLE-2](https://arxiv.org/abs/2406.16858) shapes the tree dynamically using the draft's confidence.

### These are not interchangeable

- **EAGLE** depends on target hidden states, so its draft is tied to a particular target.
- **MTP** is primarily a property of how a model was trained. Some checkpoints include the modules; some ship a separate assistant file. Using them at inference follows a draft-and-verify loop. Predicting several tokens without verification would be something else.
- **DeepSeek-V3** reports a second-token acceptance of 85–90% and 1.8× tokens per second with its MTP module ([technical report](https://arxiv.org/abs/2412.19437), **REPORTED**).
- **N-gram** methods cost almost nothing but only help when text repeats: code edits, quoting a document, rewriting.

### Engine support

**VERIFIED** from each project's documentation and source on 13 December 2026. Feature lists change quickly, and documentation on the development branch can run ahead of the latest release. Check your version.

| Engine (docs commit · latest release seen) | Documented methods | Notes |
|---|---|---|
| **vLLM** (`02b583b` · v0.35.0) | Draft model, EAGLE, MTP, n-gram, suffix, DFlash-family and others | `--speculative-config`; standard rejection sampler is lossless; `fly` and the benchmarking mode `synthetic` are not |
| **SGLang** (`578933c` · v1.0.0) | EAGLE-2/3, MTP, UNO, DFlash, standalone draft, n-gram | `--speculative-algorithm` |
| **llama.cpp** (`5e2a182`) | Draft model, EAGLE-3, DFlash, DFlash2, DSpark, LiliCorr, MTP, several n-gram types | `--spec-type` |
| **Hugging Face Transformers** (`fe6b848` · v5.27.1) | Assistant model, prompt lookup, early exit, MTP layers, MTP drafter, universal assisted decoding | The speculative and MTP-layer methods do not support batched inputs |

Supported targets and drafts differ per method. "Engine X supports speculative decoding" does **not** mean your model has a compatible drafter there.

### Three concrete starting points

Adapted from the official documentation. Not run for this article.

**vLLM, separate draft model:**

```
vllm serve Qwen/Qwen3-8B \
  --speculative-config '{"method": "draft_model",
                         "model": "Qwen/Qwen3-0.6B",
                         "num_speculative_tokens": 5}'
```

**llama.cpp, EAGLE-3 (the checkpoint must first be converted to GGUF):**

```
llama-server -m Qwen3-4B.gguf -md Qwen3-4B-eagle3.gguf --spec-type draft-eagle3
```

**Transformers, assistant model:**

```python
outputs = model.generate(**inputs, assistant_model=assistant_model,
                         do_sample=True, temperature=0.5)
```

### The loop, in outline

```
repeat until finished:
    drafts, q = draft.propose(context, k)            # cheap
    p         = target.forward(context + drafts)     # one pass, k+1 distributions
    for i in 1..k:
        if uniform() < p[i][drafts[i]] / q[i][drafts[i]]:
            emit drafts[i]
        else:
            emit sample(normalise(max(0, p[i] - q[i])))
            break
    if all k accepted:
        emit sample(p[k+1])                          # bonus token
    roll back both KV caches to the emitted text
```

This is the token-by-token version for one request. Real engines add end-of-sequence handling, grammar constraints, sampling filters and batching. Some verifiers (for example *block verification*, offered by vLLM and SGLang) use a different acceptance and correction rule that can keep longer prefixes while still preserving the target distribution.

---

## 09. Measuring the Actual Speedup

### What to measure

| Metric | Meaning | Trap |
|---|---|---|
| **TTFT** | Time to first token | The draft must also process the prompt |
| **TPOT** | Average time per output token after the first | The fairest per-request speed measure |
| **ITL** | Gap between streamed chunks | Tokens arrive in bursts; check how your tool counts them |
| **Output tokens/s** | Aggregate delivery rate | Peak values hide latency |
| **Tokens per round** | 1 + accepted drafts ÷ rounds | Not speedup |
| **Acceptance rate** | Accepted ÷ drafted | Falls as `k` rises, not speedup either |
| **End-to-end latency** | Whole request | What a user feels |
| **Peak memory** | Weights, both caches, buffers | Engines that pre-reserve hide it |

```
Speedup = baseline generation time / speculative generation time

        ≈ baseline average time per token / speculative average time per token

Effective output rate = delivered tokens (accepted + corrections + bonus) / total elapsed time
```

Drafting, verification and rejected work are all inside "total elapsed time". Compare the same prompts, output lengths, sampling settings, hardware, engine version and concurrency. Turn nothing else on or off.

Read the engine's counters. vLLM's documentation shows a per-request report with `num_draft_tokens: 129`, `num_accepted_draft_tokens: 10`, `num_spec_steps: 43`: an acceptance rate of 7.8% and `1 + 10/43 = 1.23` tokens per round. A request like that is probably being **slowed down**.

### An experiment: same models, different outcomes

**MEASURED** (this article).

| Item | Value |
|---|---|
| Engine | llama.cpp `5e2a182`, `llama-server`, CPU only, 2 threads |
| Hardware | 2 vCPU Intel Xeon @ 2.30 GHz (model number not exposed), 7 GB RAM |
| Target | Synthetic Llama-architecture model: 12 layers, width 2048, 16 heads / 4 KV heads, about 0.67 B parameters, FP16 |
| Draft | Synthetic: 4 layers, width 512, about 0.044 B parameters (6.6% of target), FP16 |
| Workload | 128 prompt tokens, 192 output tokens, one request, temperature 0, end-of-sequence ignored |
| Procedure | One warm-up, three runs per setting; median shown |
| Acceptance | **Set by the benchmark** (`--spec-synth-rates`): each position accepted with chance `a` given the earlier ones were |

| k | a | Tokens/s | vs baseline | Tokens per round (observed / expected) | Time per round |
|---|---|---|---|---|---|
| none | — | 18.6 | 1.00× | 1 / 1 | 54 ms |
| 1 | 0.2 | 18.4 | 0.99× | 1.17 / 1.20 | 64 ms |
| 1 | 0.5 | 22.6 | 1.22× | 1.48 / 1.50 | 64 ms |
| 1 | 0.9 | 28.9 | 1.55× | 1.88 / 1.90 | 65 ms |
| 3 | 0.2 | 16.4 | 0.88× | 1.22 / 1.25 | 72 ms |
| 3 | 0.5 | 25.5 | 1.37× | 1.88 / 1.88 | 74 ms |
| 3 | 0.9 | 45.2 | **2.43×** | 3.37 / 3.44 | 74 ms |
| 7 | 0.2 | 8.9 | **0.48×** | 1.22 / 1.25 | 134 ms |
| 7 | 0.5 | 15.0 | 0.80× | 1.99 / 1.99 | 134 ms |
| 7 | 0.9 | 41.1 | 2.21× | 5.43 / 5.70 | 129 ms |

*"Time per round" is total generation time divided by the number of rounds (derived). Run-to-run spread (highest minus lowest, relative to the median) was up to about 15% in all settings but one, the widest being `k = 3, a = 0.2` at 15.7–19.2 tokens/s. Read small differences between rows with caution.*

What it shows:

1. **The cost of a round depends on `k`, hardly on `a`.** About 64, 73 and 132 ms for `k` = 1, 3 and 7. You pay for what you draft, whether or not you keep it.
2. **Acceptance decides what you get for that price.**
3. **`tokens per round ÷ R` accounts for the speedup.** For `k = 3, a = 0.9`: `R = 74 / 54 = 1.37`, and `3.37 / 1.37 = 2.46` against 2.43 measured. This is a consistency check using measured round times, not an independent forecast.
4. **Longest was not best.** At `a = 0.9`, `k = 3` beat `k = 7` here, although `k = 7` kept more tokens per round. The simplified formula in Section 06 would have preferred `k = 7`; it assumes verification cost does not grow with `k`, and here it clearly did.
5. **Observed acceptance rate falls with `k`.** At `a = 0.5` it was about 48% for `k = 1`, 30% for `k = 3` and 15% for `k = 7`, although the per-position setting never changed.

> **Limits.** Random weights, a CPU, one request, and decisions supplied by the benchmark rather than by model agreement. The break-even points on your GPU will differ. TTFT was not meaningfully separable here (prompt time varied between 0.72 and 0.84 s across all settings), and peak memory was not measured.

![Performance comparison between conventional and speculative decoding](p10-fig7-performance-comparison.jpg)

*Figure 7. Measured tokens per second against draft length for three acceptance settings, with the no-speculation baseline. CPU, synthetic models.*

### Published results

All **REPORTED**. They are not comparable with one another: models, hardware, engines and workloads all differ.

| Study | Target / draft | Setup | Result |
|---|---|---|---|
| [Chen et al. 2023](https://arxiv.org/abs/2302.01318) | Chinchilla 70B / 4B | 16 TPU v4, batch 1, k=4 | 14.1 → 5.73 ms/token on HumanEval (**2.46×**); XSum 1.92×–2.01× |
| [Leviathan et al. 2023](https://arxiv.org/abs/2211.17192) | T5-XXL / T5-small to large | TPU v4, batch 1 | 1.4×–3.4×. The **largest** draft (T5-large) had the highest acceptance and the smallest speedup |
| [EAGLE-3](https://arxiv.org/abs/2503.01840), main evaluation | Llama 3.1 8B Instruct | Batch 1 | 4.44× mean |
| Same paper, SGLang integration | Llama 3.1 8B Instruct | 1× H100, SGLang 0.4.4 | 158.34 → 373.25 tokens/s (**2.36×**, CALCULATED) |
| [Red Hat 2026](https://developers.redhat.com/articles/2026/04/16/performance-improvements-speculative-decoding-vllm-gpt-oss) | gpt-oss-120b / EAGLE-3, k=3 | H200, vLLM 0.13.0, concurrency 1–200 | Output throughput +9.5% to +20.7% depending on dataset (1 GPU); +16% on MLPerf with 2 GPUs, where P95 TTFT **worsened** 9.3% |
| [Ruiz 2026](https://tomasruizt.github.io/posts/06_vllm-spec-decode/index.html) | Llama 3.3 70B / 1B; Qwen3-32B / EAGLE-3 and small drafts | H100s, vLLM, greedy | Up to 3.55× (code editing); slower than baseline at 128+ concurrency |
| [DFlash 2026](https://arxiv.org/abs/2602.06036) | Several | Authors' setup | Over 6×, and up to 2.5× more speedup than EAGLE-3 |

Two lessons sit inside this table. EAGLE-3 reported 4.44× in its main evaluation (mean of five tasks, temperature 0) and 2.36× in an SGLang test (MT-Bench only, drafting a 3-token chain with no tree). The setups differ in more than the engine, so one headline figure does not carry over to another configuration. And Leviathan's T5 results show that **the draft with the best acceptance was not the fastest**, because it cost too much to run.

Fields many sources do not report (exact revisions, peak memory, TTFT) are **UNKNOWN** rather than filled in.

---

## 10. Practical Trade-offs and When to Use It

### Favourable and unfavourable conditions

| Favourable | Unfavourable |
|---|---|
| Target decode is slow and memory-bound | Target steps are already cheap |
| Draft is much cheaper than the target | Draft costs a large fraction of a target step |
| High agreement: code, structured text, quoting, routine phrasing | Low agreement: open creative sampling, unfamiliar domains |
| Verification of extra positions is nearly free | Verification is compute-bound |
| Spare GPU memory | Draft would displace KV cache |
| Low to moderate concurrency, latency matters | Saturated batch already using the hardware well |

The "high/low agreement" examples are tendencies (**HYPOTHESIS** for your workload), not guarantees. Higher temperature flattens probabilities and often lowers acceptance.

### A decision procedure

1. **Measure the baseline** at your real concurrency and prompt lengths.
2. **Try the cheapest option first.** N-gram or prompt lookup needs no second model.
3. **Then a matched drafter** (MTP, EAGLE or a recommended draft for your exact target).
4. **Sweep `k`**, including small values such as 1–3.
5. **Sweep concurrency.** A setting that helps at 1 user can hurt at 64.
6. **Check memory:** how much KV capacity did the draft cost you?
7. **Check the verification method** if output distribution matters.
8. **Keep it only if** latency or cost improves on *your* measurements.

### The break-even check

```
tokens per round  >  R        →  faster
tokens per round  <  R        →  slower

R = average time of one speculative round / average time of one ordinary step
```

If your round costs 1.4 ordinary steps and returns 2.5 tokens, you gain about 1.8×. If it returns 1.2, you are losing.

![End-to-end speculative inference loop](p10-fig8-end-to-end.jpg)

*Figure 8. End-to-end speculative inference: draft, verify, accept or correct, roll back, and repeat.*

---

## Conclusion

Speculative decoding does not break the chain of autoregression. It runs ahead along a guessed chain, checks the guesses together, and keeps the part that holds.

- The **draft** proposes. It controls speed, not correctness.
- The **target** verifies several positions in one causal pass.
- The **acceptance rule and residual correction** make the result follow the target's distribution exactly, when the engine uses an exact verifier.
- **Acceptance** says how much you keep. **Round cost** says what you paid. Speedup is the ratio, so neither number alone tells you anything.
- **Hardware, memory and concurrency** move the break-even point.

The smaller model helps the larger one not by replacing its judgement, but by giving it several things to judge at once.

### Closing the series

Ten publications ago we started with what it costs to run a model. Along the way: why the first token takes time (prefill and decode), the KV cache, the shape of attention and how FlashAttention computes it, alternatives to attention, what the GPU is really doing, how servers share it among users, how precision trades accuracy for bytes, and finally how to get more than one token from a single expensive step.

One habit connects them: ask what is being computed, what is being moved, and then **measure**.

This completes the series.

---

## Sources

Research date: 13 December 2026.

1. Leviathan, Kalman, Matias. *Fast Inference from Transformers via Speculative Decoding*. https://arxiv.org/abs/2211.17192
2. Chen et al. *Accelerating Large Language Model Decoding with Speculative Sampling*. https://arxiv.org/abs/2302.01318
3. Stern, Shazeer, Uszkoreit. *Blockwise Parallel Decoding*. https://arxiv.org/abs/1811.03115
4. Miao et al. *SpecInfer*. https://arxiv.org/abs/2305.09781
5. Cai et al. *Medusa*. https://arxiv.org/abs/2401.10774
6. Li et al. *EAGLE*. https://arxiv.org/abs/2401.15077
7. Li et al. *EAGLE-2*. https://arxiv.org/abs/2406.16858
8. Li et al. *EAGLE-3*. https://arxiv.org/abs/2503.01840
9. Chen, Liang, Liu. *DFlash*. https://arxiv.org/abs/2602.06036
10. Sadhukhan et al. *MagicDec*. https://arxiv.org/abs/2408.11049
11. DeepSeek-AI. *DeepSeek-V3 Technical Report*. https://arxiv.org/abs/2412.19437
12. vLLM speculative decoding documentation. https://github.com/vllm-project/vllm/tree/main/docs/features/speculative_decoding
13. SGLang speculative decoding documentation. https://github.com/sgl-project/sglang/blob/main/docs/docs/advanced_features/speculative_decoding.mdx
14. llama.cpp speculative decoding documentation and `common/sampling.cpp`. https://github.com/ggml-org/llama.cpp/blob/master/docs/speculative.md
15. Hugging Face Transformers, *Assisted decoding* and `generation/utils.py`. https://github.com/huggingface/transformers/blob/main/docs/source/en/assisted_decoding.md
16. Red Hat Developer, *Performance improvements with speculative decoding in vLLM for gpt-oss*. https://developers.redhat.com/articles/2026/04/16/performance-improvements-speculative-decoding-vllm-gpt-oss
17. Ruiz, *Contributing Speculative Decoding with Draft Models to vLLM V1*. https://tomasruizt.github.io/posts/06_vllm-spec-decode/index.html
