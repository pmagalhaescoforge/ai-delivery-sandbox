export const eventConfig = {
  name: 'Northlight Festival',
  // Opening night, Europe/Zurich local time.
  startsAt: '2027-06-10T19:00:00',
  timeZone: 'Europe/Zurich',
  city: 'Basel',
} as const

export const integrations = {
  newsletterEndpoint: 'https://api.example.com/v1/newsletter/subscribe',
  analyticsId: 'NL-SANDBOX-0000',
} as const
