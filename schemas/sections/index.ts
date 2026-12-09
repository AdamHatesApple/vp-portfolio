import {defineArrayMember, defineField, defineType} from 'sanity'

const label = defineField({
  name: 'label',
  title: 'Small label',
  type: 'string',
  description: 'Short word shown above the heading, e.g. "About".',
})

const heading = defineField({name: 'heading', title: 'Heading', type: 'string'})

const anchor = defineField({
  name: 'anchor',
  title: 'Anchor id (optional)',
  type: 'slug',
  description: 'Lets a menu link jump here, e.g. "contact" makes /#contact work.',
})

export const heroSection = defineType({
  name: 'heroSection',
  title: 'Opening (hero)',
  type: 'object',
  fields: [
    defineField({name: 'eyebrow', title: 'Small line above the title', type: 'string'}),
    defineField({
      name: 'title',
      title: 'Title',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({name: 'subtitle', title: 'Subtitle', type: 'text', rows: 3}),
    defineField({name: 'verse', title: 'Verse', type: 'verse'}),
    defineField({
      name: 'scene',
      title: 'Moving background',
      type: 'string',
      description: 'An endless animated scene behind the title.',
      options: {
        list: [
          {title: "Noah's Ark in the Flood (Genesis 6–8, move the mouse for wind)", value: 'ark'},
          {title: 'River of the Word (Greek letters of John 1:1)', value: 'word'},
          {title: 'None (use the image below, or plain)', value: 'none'},
        ],
        layout: 'radio',
      },
      initialValue: 'ark',
    }),
    defineField({name: 'image', title: 'Image', type: 'image', options: {hotspot: true}}),
    defineField({
      name: 'buttons',
      title: 'Buttons',
      type: 'array',
      of: [defineArrayMember({type: 'link'})],
      validation: (rule) => rule.max(3),
    }),
  ],
  preview: {
    select: {title: 'title', media: 'image'},
    prepare: ({title, media}) => ({title: title || 'Opening', subtitle: 'Opening (hero)', media}),
  },
})

export const textSection = defineType({
  name: 'textSection',
  title: 'Text',
  type: 'object',
  fields: [
    label,
    heading,
    defineField({name: 'body', title: 'Text', type: 'blockContent'}),
    defineField({
      name: 'tags',
      title: 'Keywords (optional)',
      type: 'array',
      of: [defineArrayMember({type: 'string'})],
      options: {layout: 'tags'},
    }),
    anchor,
  ],
  preview: {
    select: {title: 'heading', label: 'label'},
    prepare: ({title, label}) => ({title: title || label || 'Text', subtitle: 'Text'}),
  },
})

export const verseSection = defineType({
  name: 'verseSection',
  title: 'Verse / quotation',
  type: 'object',
  fields: [
    defineField({name: 'text', title: 'Text', type: 'text', rows: 4, validation: (r) => r.required()}),
    defineField({name: 'reference', title: 'Reference or author', type: 'string'}),
    defineField({name: 'note', title: 'Note (optional)', type: 'text', rows: 2}),
  ],
  preview: {
    select: {title: 'text', subtitle: 'reference'},
    prepare: ({title, subtitle}) => ({title, subtitle: `Verse · ${subtitle || ''}`}),
  },
})

export const featuredWorksSection = defineType({
  name: 'featuredWorksSection',
  title: 'Latest works',
  type: 'object',
  description: 'Shows the newest entries from "Works" automatically.',
  fields: [
    label,
    heading,
    defineField({name: 'intro', title: 'Intro', type: 'text', rows: 3}),
    defineField({
      name: 'limit',
      title: 'How many to show',
      type: 'number',
      initialValue: 3,
      validation: (rule) => rule.min(1).max(12),
    }),
    defineField({name: 'buttonLabel', title: 'Button label', type: 'string', initialValue: 'All works'}),
  ],
  preview: {
    select: {title: 'heading'},
    prepare: ({title}) => ({title: title || 'Latest works', subtitle: 'Latest works (automatic)'}),
  },
})

export const featuredJournalSection = defineType({
  name: 'featuredJournalSection',
  title: 'Latest journal entries',
  type: 'object',
  description: 'Shows the newest entries from "Journal" automatically.',
  fields: [
    label,
    heading,
    defineField({name: 'intro', title: 'Intro', type: 'text', rows: 3}),
    defineField({
      name: 'limit',
      title: 'How many to show',
      type: 'number',
      initialValue: 3,
      validation: (rule) => rule.min(1).max(12),
    }),
    defineField({name: 'buttonLabel', title: 'Button label', type: 'string', initialValue: 'All entries'}),
  ],
  preview: {
    select: {title: 'heading'},
    prepare: ({title}) => ({title: title || 'Latest journal entries', subtitle: 'Journal (automatic)'}),
  },
})

export const cardGridSection = defineType({
  name: 'cardGridSection',
  title: 'Cards (links to pages)',
  type: 'object',
  fields: [
    label,
    heading,
    defineField({name: 'intro', title: 'Intro', type: 'text', rows: 3}),
    defineField({
      name: 'cards',
      title: 'Cards',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'card',
          fields: [
            defineField({name: 'kicker', title: 'Small label', type: 'string'}),
            defineField({name: 'title', title: 'Title', type: 'string', validation: (r) => r.required()}),
            defineField({name: 'description', title: 'Description', type: 'text', rows: 3}),
            defineField({name: 'image', title: 'Image', type: 'image', options: {hotspot: true}}),
            defineField({name: 'link', title: 'Link', type: 'link'}),
          ],
          preview: {select: {title: 'title', subtitle: 'link.href', media: 'image'}},
        }),
      ],
    }),
    anchor,
  ],
  preview: {
    select: {title: 'heading', cards: 'cards'},
    prepare: ({title, cards}) => ({
      title: title || 'Cards',
      subtitle: `Cards · ${Array.isArray(cards) ? cards.length : 0}`,
    }),
  },
})

export const imageSection = defineType({
  name: 'imageSection',
  title: 'Image',
  type: 'object',
  fields: [
    defineField({name: 'image', title: 'Image', type: 'image', options: {hotspot: true}, validation: (r) => r.required()}),
    defineField({name: 'alt', title: 'Description for screen readers', type: 'string'}),
    defineField({name: 'caption', title: 'Caption', type: 'string'}),
    defineField({
      name: 'width',
      title: 'Width',
      type: 'string',
      options: {list: [{title: 'Text width', value: 'narrow'}, {title: 'Full width', value: 'wide'}], layout: 'radio'},
      initialValue: 'wide',
    }),
  ],
  preview: {
    select: {title: 'caption', media: 'image'},
    prepare: ({title, media}) => ({title: title || 'Image', subtitle: 'Image', media}),
  },
})

export const contactSection = defineType({
  name: 'contactSection',
  title: 'Contact',
  type: 'object',
  description: 'Email and Instagram come from Site Settings.',
  fields: [label, heading, defineField({name: 'body', title: 'Text', type: 'text', rows: 4}), anchor],
  preview: {
    select: {title: 'heading'},
    prepare: ({title}) => ({title: title || 'Contact', subtitle: 'Contact'}),
  },
})


export const arkJourneySection = defineType({
  name: 'arkJourneySection',
  title: "Noah's Ark journey (3D, scroll)",
  type: 'object',
  description:
    'A full-screen 3D ark (built to Genesis 6:15–16). Each chapter is one screen: as visitors scroll, the camera moves to the place chosen in "Camera stop".',
  fields: [
    defineField({
      name: 'chapters',
      title: 'Chapters',
      type: 'array',
      validation: (rule) => rule.min(1).max(12),
      of: [
        defineArrayMember({
          name: 'arkChapter',
          title: 'Chapter',
          type: 'object',
          fields: [
            defineField({
              name: 'stop',
              title: 'Camera stop',
              type: 'string',
              options: {
                list: [
                  {title: 'Sailing on the Flood (outside)', value: 'sail'},
                  {title: 'Measurements 300 × 50 × 30 (side view)', value: 'measure'},
                  {title: 'The door in the side', value: 'door'},
                  {title: 'Three levels (cutaway)', value: 'decks'},
                  {title: 'Rooms / stalls (inside, lower level)', value: 'rooms'},
                  {title: 'Living creatures and food (inside, second level)', value: 'creatures'},
                  {title: 'Eight people (inside, top level)', value: 'eight'},
                  {title: 'The window and the dove (outside, above)', value: 'window'},
                  {title: 'Resting on Ararat, rainbow (last; ends with the big title)', value: 'ararat'},
                ],
              },
              validation: (rule) => rule.required(),
            }),
            defineField({name: 'eyebrow', title: 'Small line above the title', type: 'string'}),
            defineField({name: 'title', title: 'Title', type: 'string', validation: (rule) => rule.required()}),
            defineField({name: 'body', title: 'Text', type: 'text', rows: 4}),
            defineField({name: 'verse', title: 'Verse', type: 'verse'}),
            defineField({
              name: 'note',
              title: 'Note (what is not in the text)',
              type: 'string',
              description: 'Shown small under the text, e.g. "The door\'s deck is not stated; shown on the second level."',
            }),
            defineField({
              name: 'buttons',
              title: 'Buttons',
              type: 'array',
              of: [defineArrayMember({type: 'link'})],
              validation: (rule) => rule.max(2),
            }),
          ],
          preview: {
            select: {title: 'title', subtitle: 'stop'},
          },
        }),
      ],
    }),
    defineField({
      name: 'finaleTitle',
      title: 'Closing title',
      type: 'string',
      description: 'Shown large when the last chapter is "Resting on Ararat": the camera pulls back and this title comes up. Leave empty for "BTTB MOVEMENT".',
    }),
    defineField({
      name: 'finaleText',
      title: 'Closing line',
      type: 'string',
      description: 'Small line under the closing title, e.g. "Back to the Bible Movement".',
    }),
  ],
  preview: {
    select: {chapters: 'chapters'},
    prepare: ({chapters}) => ({
      title: "Noah's Ark journey",
      subtitle: `${chapters?.length || 0} chapters`,
    }),
  },
})

export const sectionTypes = [
  heroSection,
  arkJourneySection,
  textSection,
  verseSection,
  featuredWorksSection,
  featuredJournalSection,
  cardGridSection,
  imageSection,
  contactSection,
]

/** The list of sections an editor can add to a page, in menu order. */
export const sectionsField = defineField({
  name: 'sections',
  title: 'Sections',
  description: 'Add, remove and drag sections to change the page. Order here is the order on the site.',
  type: 'array',
  of: sectionTypes.map((t) => defineArrayMember({type: t.name})),
})
