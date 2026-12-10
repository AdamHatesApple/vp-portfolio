import {BookIcon} from '@sanity/icons'
import {defineArrayMember, defineField, defineType} from 'sanity'
import verses from '../sanity/dailyVerseDefaults.json'

/** "Word for today" on The Bible: the English and Korean wording of each verse. The original-language text comes from the site's own Bible text. */
export default defineType({
  name: 'dailyVerses',
  title: 'Word for today',
  type: 'document',
  icon: BookIcon,
  fields: [
    defineField({
      name: 'verses',
      title: '오늘의 말씀 목록',
      description:
        'The Bible 첫 화면에서 바다가 갈라질 때 하루에 하나씩 나오는 말씀입니다. 여기서는 영어 본문, 한글 번역, 한글 장절 표기를 고칩니다. 원어 글자는 사이트의 성경 본문에서 가져오므로, 새 구절을 더하는 일은 아직 개발 쪽에서 해야 합니다.',
      type: 'array',
      initialValue: verses,
      options: {sortable: false},
      of: [
        defineArrayMember({
          type: 'object',
          name: 'dailyVerse',
          fields: [
            defineField({name: 'ref', title: '구절 (바꾸지 않습니다)', description: '어느 구절인지 알아보는 이름표입니다.', type: 'string', readOnly: true}),
            defineField({name: 'refKo', title: '한글 장절 표기', type: 'string'}),
            defineField({name: 'kjv', title: '영어 본문 (KJV)', type: 'text', rows: 3}),
            defineField({name: 'ko', title: '한글 번역', type: 'text', rows: 3}),
          ],
          preview: {select: {title: 'ref', subtitle: 'ko'}},
        }),
      ],
    }),
  ],
  preview: {prepare: () => ({title: 'Word for today · 오늘의 말씀'})},
})
