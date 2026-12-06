export const isManualLead = (source: string) => source === "manual" || source === "manual_facebook";
export const leadSourceOptions = ["Facebook", "Trung", "Website", "Referral", "Google", "Unknown"];
export const leadSourceLabel = (source: string, attribution?: string | null) => attribution || (source === "meta" || source === "manual_facebook" ? "Facebook" : source === "manual" ? "Unknown" : "Website");
export function salesLeadSource(sale: {source:string;leadSource?:string|null;referralCode?:string|null;acquisitionSource?:string|null}) {
  if(sale.leadSource) return sale.leadSource;
  if(sale.referralCode) return `Referral: ${sale.referralCode}`;
  if(["facebook","fb","meta"].includes((sale.acquisitionSource || "").toLowerCase())) return "Facebook";
  return leadSourceLabel(sale.source);
}
