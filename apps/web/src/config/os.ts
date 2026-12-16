// Endpoint in Cacao OS (apps/os) that receives the contact form.
// Override with PUBLIC_LEADS_ENDPOINT to test against a local OS (http://localhost:3001/api/leads).
export const LEADS_ENDPOINT: string =
    import.meta.env.PUBLIC_LEADS_ENDPOINT || "https://os.cacaoandavocado.co/api/leads";
