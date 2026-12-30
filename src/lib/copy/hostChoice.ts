// Text of the host chooser on the dashboard, for a person with a role on more than one host.

export const hostChoiceCopy = {
  heading: 'Show another host',
  otherPagesActFor: (hostName: string) =>
    `The other host pages and every change still act for ${hostName}.`,
} as const;
