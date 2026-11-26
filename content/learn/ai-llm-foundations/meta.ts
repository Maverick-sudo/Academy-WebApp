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
    { slug: 'publication-01', title: "Why a Bigger GPU Doesn't Always Mean Faster AI Inference", fileName: 'publication01.md', relatedChapter: '06-hardware-economics-and-inference' },
    { slug: 'publication-02', title: 'Why Your AI Takes Time to Think Before It Starts Speaking', fileName: 'publication02.md', relatedChapter: '04-ai-network-infrastructure' },
    { slug: 'publication-03', title: 'The KV Cache: The Memory Behind Every Token', fileName: 'publication-03.md', relatedChapter: '07-kv-cache-ssm-context-engineering' },
    { slug: 'publication-04', title: 'Multi-Head Attention, Grouped-Query Attention and Multi-Query Attention', fileName: 'publication-04-mha-gqa-mqa.md', relatedChapter: '09-self-attention-mha-and-cross-attention' },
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
