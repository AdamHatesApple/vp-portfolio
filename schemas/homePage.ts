import {HomeIcon} from '@sanity/icons'
import {defineField, defineType} from 'sanity'
import {sectionsField} from './sections'

export default defineType({
  name: 'homePage',
  title: 'Home Page',
  type: 'document',
  icon: HomeIcon,
  fields: [
    defineField({
      name: 'title',
      title: 'Internal title',
      type: 'string',
      initialValue: 'Home',
      readOnly: true,
    }),
    defineField({
      name: 'seoDescription',
      title: 'Search description',
      type: 'text',
      rows: 3,
      description: 'Shown by Google and link previews. Keep it under about 160 characters.',
      validation: (rule) => rule.max(200),
    }),
    sectionsField,
  ],
  preview: {prepare: () => ({title: 'Home Page'})},
})
