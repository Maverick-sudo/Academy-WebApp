import type { CourseMeta } from '@/lib/learn'

const meta: CourseMeta = {
  title: 'AI & LLM Foundations',
  description: 'Tokens, transformers, agents, benchmarking, inference infrastructure, attention and interpretability, restored from handwritten notes.',
  hierarchy: {
    domain: 'Artificial Intelligence',
    subdomain: 'LLM Engineering',
    pathway: 'AI & LLM Foundations',
  },
  publications: [
    { slug: 'publication-01', title: "Why a Bigger GPU Doesn't Always Mean Faster AI Inference", fileName: 'publication-01-GPU-economics.md', relatedChapter: '06-hardware-economics-and-inference' },
    { slug: 'publication-02', title: 'Why Your AI Takes Time to Think Before It Starts Speaking', fileName: 'publication-02-Prefill-and-decode.md', relatedChapter: '04-ai-network-infrastructure' },
    { slug: 'publication-03', title: 'The KV Cache: The Memory Behind Every Token', fileName: 'publication-03-KV-cache.md', relatedChapter: '07-kv-cache-ssm-context-engineering' },
    { slug: 'publication-04', title: 'Multi-Head Attention, Grouped-Query Attention and Multi-Query Attention', fileName: 'publication-04-mha-gqa-mqa.md', relatedChapter: '09-self-attention-mha-and-cross-attention' },
    { slug: 'publication-05', title: 'FlashAttention: Making Transformer Attention More Memory-Efficient', fileName: 'publication-05-flashattention.md', relatedChapter: '09-self-attention-mha-and-cross-attention' },
    { slug: 'publication-06', title: 'Beyond Attention: State Space Models and Hybrid Architectures', fileName: 'publication-06-state-space-models-and-hybrid-architectures.md', relatedChapter: '07-kv-cache-ssm-context-engineering' },
    { slug: 'publication-07', title: 'The GPU Is Not Just Doing Math: Understanding LLM Inference Through Kernels, Memory and Hardware Utilization', fileName: 'publication-07-the-gpu-is-not-just-doing-math.md', relatedChapter: '06-hardware-economics-and-inference' },
    { slug: 'publication-08', title: 'Continuous Batching and PagedAttention: How Inference Servers Handle Multiple Users Efficiently', fileName: 'publication-08-continuous-batching-and-pagedattention.md', relatedChapter: '06-hardware-economics-and-inference' },
    { slug: 'publication-09', title: 'Quantization: Making Large Models Smaller — Understanding Precision, Memory and Inference Performance', fileName: 'publication-09-quantization.md', relatedChapter: '08-quantization-optimization-and-metadata' },
    { slug: 'publication-10', title: 'Speculative Decoding and Faster Token Generation: How AI Models Generate Multiple Tokens More Efficiently', fileName: 'publication-10-speculative-decoding.md', relatedChapter: '06-hardware-economics-and-inference' },
  ],
  chapters: [
    '01-the-idea-behind-ai-models',
    '02-agents-tools-and-mcp',
    '03-benchmark-methodology',
    'technical-correction-register',
    '04-ai-network-infrastructure',
    '05-mechanistic-interpretability',
    '06-hardware-economics-and-inference',
    '07-kv-cache-ssm-context-engineering',
    '08-quantization-optimization-and-metadata',
    '09-self-attention-mha-and-cross-attention',
    'source-audit',
  ],
  duration: '2h',
  difficulty: 'Intermediate',
}

export default meta
