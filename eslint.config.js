import js from '@eslint/js'
import ts from 'typescript-eslint'
import vue from 'eslint-plugin-vue'
import globals from 'globals'
export default [
  js.configs.recommended, ...ts.configs.recommended, ...vue.configs['flat/essential'],
  { languageOptions: { globals: globals.browser } },
  { files: ['tools/**/*.mjs'], languageOptions: { globals: globals.node } },
  { files: ['studio.js'], languageOptions: { globals: { MS: 'readonly', ort: 'readonly' } } },
  { files: ['**/*.vue'], languageOptions: { parserOptions: { parser: ts.parser } },
    rules: { 'vue/multi-word-component-names': 'off' } },
]
