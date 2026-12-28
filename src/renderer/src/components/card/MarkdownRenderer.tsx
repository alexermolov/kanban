import { marked } from 'marked'

interface MarkdownRendererProps {
  text: string
}

export function MarkdownRenderer({ text }: MarkdownRendererProps) {
  const html = marked.parse(text, { breaks: true, gfm: true })
  return <div className="markdown-body" dangerouslySetInnerHTML={{ __html: html }} />
}
