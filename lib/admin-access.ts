export function isAdminEmail(email:string|undefined|null,allowlist:string|undefined){return !!email&&!!allowlist&&allowlist.split(',').map(v=>v.trim().toLowerCase()).filter(Boolean).includes(email.trim().toLowerCase())}
export function csvCell(value:unknown){let text=String(value??'');if(/^[\s]*[=+@-]/.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"'}
