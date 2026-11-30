export const PUBLISHER_DOCUMENT_ACCEPT = 'application/pdf,image/jpeg,image/png'
const FILE_EXTENSION = /\.(pdf|jpe?g|png)$/i

export function validatePublisherDocument(file: File): string | undefined {
  const validType = file.type
    ? PUBLISHER_DOCUMENT_ACCEPT.split(',').includes(file.type)
    : FILE_EXTENSION.test(file.name)
  if (!validType || file.size === 0) {
    return 'Choose a PDF, JPEG, or PNG registration document.'
  }
  if (file.size > 10 * 1024 * 1024) {
    return 'Choose a document that is 10 MB or smaller.'
  }
}
