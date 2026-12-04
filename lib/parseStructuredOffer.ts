export function parseStructuredOffer(text: string) {
  const getField = (field: string) => {
    const regex = new RegExp(`${field}:\\s*([\\s\\S]*?)(?=\\n[A-Z_]+:|$)`, "i")
    const match = text.match(regex)
    return match ? match[1].trim() : ""
  }

  return {
    title: getField("TITLE"),
    company: getField("COMPANY"),
    location: getField("LOCATION"),
    country: getField("COUNTRY"),
    salary: getField("SALARY"),
    type: getField("TYPE"),
    sector: getField("SECTOR"),
    mail: getField("EMAIL"),
    link: getField("LINK"),
    description: getField("DESCRIPTION"),
    requirements: getField("REQUIREMENTS")
  }
}