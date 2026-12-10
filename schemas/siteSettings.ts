import {CogIcon} from '@sanity/icons'
import {defineArrayMember, defineField, defineType} from 'sanity'
import {legacySiteSettingsFields} from './legacy/siteSettingsLegacyFields'

export default defineType({
  name: 'siteSettings',
  title: 'Site Settings',
  type: 'document',
  icon: CogIcon,
  fields: [
    defineField({name: 'siteTitle', title: 'Site name', type: 'string'}),
    defineField({
      name: 'tagline',
      title: 'Tagline',
      type: 'string',
      description: 'One line shown under the name in the footer, e.g. "Back to the Bible Movement".',
    }),
    defineField({
      name: 'seoDescription',
      title: 'Default search description',
      type: 'text',
      rows: 3,
      validation: (rule) => rule.max(200),
    }),
    defineField({
      name: 'navigation',
      title: 'Menu',
      description: 'Links in the top menu, in this order.',
      type: 'array',
      of: [defineArrayMember({type: 'link'})],
    }),
    defineField({name: 'email', title: 'Email', type: 'string'}),
    defineField({name: 'instagramPrimary', title: 'Instagram (main)', type: 'string', description: 'e.g. @bttbmovement'}),
    defineField({name: 'instagramSecondary', title: 'Instagram (second)', type: 'string'}),
    defineField({name: 'footerNote', title: 'Footer note', type: 'text', rows: 2}),
    ...legacySiteSettingsFields,
  ],
  preview: {prepare: () => ({title: 'Site Settings'})},
})
