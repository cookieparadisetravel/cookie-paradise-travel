export const isManualLead = (source: string) => source === "manual" || source === "manual_facebook";
export const leadSourceLabel = (source: string) => source === "meta" || source === "manual_facebook" ? "Facebook" : source === "manual" ? "Manual entry" : "Website";
