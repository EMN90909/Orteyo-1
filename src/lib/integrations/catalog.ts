export const INTEGRATION_CATALOG = [
  { providerSlug: "github", category: "SOURCE CONTROL", name: "GitHub", description: "Connect a repository to generate and review Orteyo SDK integrations.", fields: ["accessToken"], publicFields: ["repository"] },
  { providerSlug: "supabase", category: "DATABASE", name: "Supabase", description: "Associate this project with a Supabase project for verification event storage.", fields: ["accessToken"], publicFields: ["projectRef"] },
  { providerSlug: "clerk", category: "AUTHENTICATION", name: "Clerk", description: "Connect Clerk authentication and configure verification callbacks.", fields: ["secretKey"], publicFields: ["publishableKey", "applicationName"] },
  { providerSlug: "auth0", category: "AUTHENTICATION", name: "Auth0", description: "Connect an Auth0 application and configure verification callbacks.", fields: ["clientSecret"], publicFields: ["domain", "clientId"] },
  { providerSlug: "firebase", category: "AUTHENTICATION", name: "Firebase", description: "Connect a Firebase project and configure supported authentication callbacks.", fields: ["webApiKey"], publicFields: ["projectId"] },
];
