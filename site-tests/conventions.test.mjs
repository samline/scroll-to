import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { test } from 'node:test'
import ts from 'typescript'

const sourceFiles = async directory => {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = await Promise.all(
    entries.map(entry => {
      const path = new URL(entry.name + (entry.isDirectory() ? '/' : ''), directory)
      return entry.isDirectory() ? sourceFiles(path) : path
    })
  )
  return files.flat().filter(path => /\.(astro|ts|js|mjs)$/.test(path.pathname))
}

test('maintained integrations use functions without classes or this', async () => {
  const roots = ['../shared/components/', '../shared/lib/', '../landing/src/', '../docs/src/']
  const files = (
    await Promise.all(roots.map(root => sourceFiles(new URL(root, import.meta.url))))
  ).flat()
  const violations = []
  for (const path of files) {
    const source = await readFile(path, 'utf8')
    const scripts = path.pathname.endsWith('.astro')
      ? [...source.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script(?:[\s/][^>]*)?>/gi)].map(
          match => match[1]
        )
      : [source]
    for (const script of scripts) {
      const ast = ts.createSourceFile(
        path.pathname,
        script,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TS
      )
      const inspect = node => {
        if (
          ts.isClassDeclaration(node) ||
          ts.isClassExpression(node) ||
          node.kind === ts.SyntaxKind.ThisKeyword
        )
          violations.push(path.pathname)
        ts.forEachChild(node, inspect)
      }
      inspect(ast)
    }
  }
  assert.deepEqual(violations, [])
})

// A literal attribute written before {...spread} on the same element wins over
// the passed prop (the browser keeps the first duplicate), so <Field type="password">
// rendered as plain text. Native controls must take `type` from props instead.
export const shadowedTypes = source =>
  [
    ...source
      .replace(/^---[\s\S]*?---/, '')
      .matchAll(/<(input|button|select|textarea)\b((?:[^<>{}]|\{[^{}]*\})*?)\{\.\.\.\w+\}/g),
  ]
    .filter(match => /\stype=["{]/.test(match[2]))
    .map(match => match[1])

test('native controls never shadow a passed type with a literal before the spread', async () => {
  assert.deepEqual(shadowedTypes('<input type="text" {...attributes} id={id} />'), ['input'])
  assert.deepEqual(shadowedTypes('<input {...attributes} type={type} id={id} />'), [])
  const roots = ['../shared/components/', '../landing/src/', '../docs/src/']
  const files = (await Promise.all(roots.map(root => sourceFiles(new URL(root, import.meta.url)))))
    .flat()
    .filter(path => path.pathname.endsWith('.astro'))
  const violations = []
  for (const path of files)
    for (const tag of shadowedTypes(await readFile(path, 'utf8')))
      violations.push(`${path.pathname}: <${tag}>`)
  assert.deepEqual(violations, [])
  const field = await readFile(new URL('../shared/components/Field.astro', import.meta.url), 'utf8')
  assert.match(field, /type = 'text'/)
})
