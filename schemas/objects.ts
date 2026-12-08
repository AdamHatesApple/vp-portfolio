import {defineField, defineType} from 'sanity'

/** A button or menu link. Use a path like "/works" for pages on this site, or a full https:// address. */
export const link = defineType({
  name: 'link',
  title: 'Link',
  type: 'object',
  fields: [
    defineField({
      name: 'label',
      title: 'Label',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'href',
      title: 'Where it goes',
      type: 'string',
      description:
        'A page on this site such as /works, /journal, /bible, /about, a section such as /#contact, or a full address starting with https://',
      validation: (rule) =>
        rule.required().custom((value) => {
          if (!value) return true
          return value.startsWith('/') || value.startsWith('https://') || value.startsWith('mailto:')
            ? true
            : 'Start with "/", "https://" or "mailto:"'
        }),
    }),
  ],
  preview: {
    select: {title: 'label', subtitle: 'href'},
  },
})

export const verse = defineType({
  name: 'verse',
  title: 'Scripture verse',
  type: 'object',
  fields: [
    defineField({name: 'text', title: 'Verse text', type: 'text', rows: 3}),
    defineField({
      name: 'reference',
      title: 'Reference',
      type: 'string',
      description: 'For example: Genesis 1:31',
    }),
  ],
})
