import {DocumentIcon} from '@sanity/icons'
import {defineField, defineType} from 'sanity'
import {sectionsField} from './sections'

export default defineType({
  name: 'page',
  title: 'Page',
  type: 'document',
  icon: DocumentIcon,
  fields: [
    defineField({name: 'title', title: 'Title', type: 'string', validation: (r) => r.required()}),
    defineField({
      name: 'slug',
      title: 'Address',
      type: 'slug',
      description: 'The page will live at bttbmovement.com/<address>. Click "Generate".',
      options: {source: 'title', maxLength: 64},
      validation: (rule) =>
        rule.required().custom((value) => {
          const reserved = [
            'works', 'projects', 'journal', 'bible', 'studio', 'api', 'my-album',
            'my-vision', 'greek-letter-game', 'greek-blocks',
          ]
          return value?.current && reserved.includes(value.current)
            ? 'This address is already used by another part of the site'
            : true
        }),
    }),
    defineField({name: 'intro', title: 'Intro', type: 'text', rows: 3}),
    defineField({
      name: 'seoDescription',
      title: 'Search description',
      type: 'text',
      rows: 3,
      validation: (rule) => rule.max(200),
    }),
    sectionsField,
  ],
  preview: {
    select: {title: 'title', slug: 'slug.current'},
    prepare: ({title, slug}) => ({title, subtitle: slug ? `/${slug}` : 'No address yet'}),
  },
})
