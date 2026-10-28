/** Landing page content. Business details mirror the three demo businesses (backend/app/seed_demo.py). */

export type Slide = {
  key: string
  tab: string
  name: string
  slug: string
  hours: string
  color: string
  bg: string
  bgAlt: string
  bgPosition: string
  services: [string, string][]
  times: string[]
  picked: string
  booked: string
}

export const SLIDES: Slide[] = [
  {
    key: 'salon',
    tab: 'Salon',
    name: 'Glow Salon',
    slug: 'glow-salon',
    hours: 'Open today · 10:00 – 20:00',
    color: '#B8336A',
    bg: '/landing/bg-salon.webp',
    bgAlt: 'A makeup artist working on a client under a ring light',
    bgPosition: '30% 40%',
    services: [['Haircut + Beard', '₹400'], ['Facial', '₹900'], ['Hair Spa', '₹800']],
    times: ['15:00', '15:15', '15:45', '16:00', '16:15', '16:30'],
    picked: '15:45',
    booked: 'Haircut + beard · 15:45',
  },
  {
    key: 'clinic',
    tab: 'Clinic',
    name: 'Dr. Mehta Clinic',
    slug: 'dr-mehta-clinic',
    hours: 'Open today · 09:00 – 21:00',
    color: '#1F5FA8',
    bg: '/landing/bg-clinic.webp',
    bgAlt: 'A smiling doctor in a white coat with a stethoscope',
    bgPosition: '45% 35%',
    services: [['General Consultation', '₹400'], ['Follow-up Visit', '₹200'], ['Health Check-up', '₹900']],
    times: ['09:00', '09:15', '09:45', '10:00', '10:30', '11:00'],
    picked: '09:45',
    booked: 'Consultation · 09:45',
  },
  {
    key: 'physio',
    tab: 'Physio',
    name: 'FlexPhysio',
    slug: 'flexphysio',
    hours: 'Open today · 08:00 – 20:00',
    color: '#2F7D5B',
    bg: '/landing/bg-physio.webp',
    bgAlt: 'A physiotherapist guiding a patient through a shoulder stretch',
    bgPosition: '35% 45%',
    services: [['Physio Session', '₹600'], ['Sports Massage', '₹700'], ['Back Pain Therapy', '₹650']],
    times: ['16:00', '16:30', '17:15', '17:45', '18:30', '19:00'],
    picked: '17:15',
    booked: 'Physio session · 17:15',
  },
]

export type StripPhoto = { src: string; alt: string; label: string; position?: string }

export const STRIP: StripPhoto[][] = [
  [
    { src: 's1', alt: 'A stylist smiling while styling a client’s hair', label: 'Hair styling · 45 min' },
    { src: 'c1', alt: 'A smiling doctor in a white coat', label: 'Consultation · 15 min' },
    { src: 'p1', alt: 'A physiotherapist stretching a patient’s shoulder', label: 'Physio session · 45 min' },
    { src: 's-customer', alt: 'A smiling woman after a haircut at a salon', label: 'Haircut · 30 min', position: '50% 25%' },
    { src: 'c3', alt: 'Two dentists with a patient in a dental chair', label: 'Dental check-up · 30 min' },
    { src: 'p3', alt: 'A therapist treating a patient on a massage table', label: 'Back pain · 30 min' },
    { src: 's2', alt: 'A hairdresser cutting a client’s hair', label: 'Hair spa · 1 h' },
  ],
  [
    { src: 'p2', alt: 'A physiotherapist assessing a patient’s shoulder', label: 'Assessment · 30 min' },
    { src: 'c2', alt: 'A doctor writing notes with a patient', label: 'Follow-up visit · 10 min' },
    { src: 's-makeup', alt: 'A makeup artist applying makeup under a ring light', label: 'Bridal makeup · 2 h' },
    { src: 'p4', alt: 'Hands giving a back massage', label: 'Sports massage · 45 min' },
    { src: 'c4', alt: 'A dentist preparing for a check-up', label: 'Dental cleaning · 30 min' },
    { src: 's3', alt: 'A barber trimming a client’s hair', label: 'Beard trim · 15 min' },
    { src: 'p5', alt: 'Hands supporting a patient’s knee', label: 'Knee rehab · 45 min' },
  ],
]

export const STEPS: [string, string][] = [
  ['Share your link', 'On WhatsApp, Instagram or a QR card at the counter.'],
  ['Customers pick a free time', 'Only real gaps show: your hours, your breaks and how long each service takes.'],
  ['You see it on today’s board', 'Each booking lands on your dashboard with its own reference number.'],
  ['Nobody gets the same slot', 'The database itself refuses a second booking, and the customer sees the next free times.'],
]

export const PLAN = [
  'Unlimited bookings and customers',
  'Your booking page in your colours',
  'Today, week and monthly stats',
  'WhatsApp messages ready to send',
]

export const FAQ: [string, string][] = [
  ['Do my customers need an app?', 'No. Your page opens in any phone browser. They pick a time, type their name and number, and get a booking ID.'],
  ['Does SlotEase send WhatsApp messages?', 'Not on its own yet. After booking, the customer and you each get a WhatsApp button with the message already typed. Automatic reminders are planned.'],
  ['Can customers pay online?', 'Not yet. They pay at the visit, as today. Advance payment through Razorpay is planned to cut no-shows further.'],
  ['We close for lunch and in the evening.', 'Set up to three sessions a day. Nothing can be booked in the gaps, and a service never runs into a break.'],
  ['Can each staff member have a calendar?', 'Not yet. Today there is one calendar per business; separate staff calendars are planned.'],
  ['Who can see my customers?', 'Only you. Every business is kept apart, and each screen is tested so one business can never read another’s bookings.'],
]
