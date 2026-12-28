import type { Extensions } from '@tiptap/core'
import { CodeBlockLowlight } from '@tiptap/extension-code-block-lowlight'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { TableKit } from '@tiptap/extension-table'
import { Markdown } from '@tiptap/markdown'
import StarterKit from '@tiptap/starter-kit'
import { common, createLowlight } from 'lowlight'

/** TipTap hep ``` yazar; içinde ``` geçen blok kapanıp bozulmasın diye çiti uzatır. */
export const SafeCodeBlock = CodeBlockLowlight.extend({
  renderMarkdown(node, h) {
    const text = node.content ? h.renderChildren(node.content) : ''
    const longest = Math.max(2, ...(text.match(/`{3,}/g) ?? []).map(x => x.length))
    const fence = '`'.repeat(longest + 1)
    return `${fence}${node.attrs?.language ?? ''}\n${text}\n${fence}`
  },
})

/** Editör ve testler aynı şemayı kullanır. */
export const schema = (codeBlock: typeof SafeCodeBlock = SafeCodeBlock): Extensions => [
  StarterKit.configure({ codeBlock: false, link: { openOnClick: false } }),
  codeBlock.configure({ lowlight: createLowlight(common) }),
  TableKit, TaskList, TaskItem.configure({ nested: true }), Markdown,
]
