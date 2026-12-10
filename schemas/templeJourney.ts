import {SunIcon} from '@sanity/icons'
import {defineArrayMember, defineField, defineType} from 'sanity'
import chapters from '../sanity/templeDefaults.json'

const STOPS = chapters.map((c) => ({title: c.title, value: c.stop}))

/** The temple journey at the top of Works: the words beside each scene. The 3D scenes themselves are code. */
export default defineType({
  name: 'templeJourney',
  title: 'Temple journey',
  type: 'document',
  icon: SunIcon,
  fields: [
    defineField({
      name: 'chapters',
      title: '장면별 글',
      description: 'Works 맨 위 성전 여정에서 장면마다 나오는 글입니다. 순서를 바꾸면 장면 순서도 바뀝니다.',
      type: 'array',
      initialValue: chapters,
      of: [
        defineArrayMember({
          type: 'object',
          name: 'templeChapter',
          fields: [
            defineField({
              name: 'stop',
              title: '카메라가 서는 곳',
              description: '이 글이 나올 때 보여 줄 3D 장면입니다.',
              type: 'string',
              options: {list: STOPS},
              validation: (rule) => rule.required(),
            }),
            defineField({name: 'eyebrow', title: '제목 위 작은 글 (성경 범위)', type: 'string'}),
            defineField({name: 'title', title: '제목', type: 'string', validation: (rule) => rule.required()}),
            defineField({name: 'lead', title: '제목 아래 금색 한 줄', type: 'string'}),
            defineField({name: 'body', title: '설명', type: 'text', rows: 4}),
            defineField({name: 'verse', title: '성경 구절', type: 'verse'}),
            defineField({
              name: 'note',
              title: '본문에 없는 것',
              description: '"Not in the text" 표시와 함께 나옵니다. 추정이나 재구성인 부분을 밝히는 자리입니다.',
              type: 'text',
              rows: 2,
            }),
          ],
          preview: {select: {title: 'title', subtitle: 'eyebrow'}},
        }),
      ],
    }),
  ],
  preview: {prepare: () => ({title: 'Temple journey · 성전 여정'})},
})
