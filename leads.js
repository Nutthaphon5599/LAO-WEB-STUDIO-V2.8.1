const LEAD_STATUSES = ['new','contacted','quotation_sent','in_progress','waiting','completed','cancelled'];

function cleanLead(lead){
  return {
    name:String(lead.name||'').trim(),
    phone:String(lead.phone||'').trim(),
    email:String(lead.email||'').trim()||null,
    business_name:String(lead.business_name||'').trim()||null,
    service:String(lead.service||'website'),
    budget:String(lead.budget||'').trim()||null,
    message:String(lead.message||'').trim(),
    preferred_contact:String(lead.preferred_contact||'whatsapp'),
    language:['lo','th','en'].includes(lead.language)?lead.language:'lo',
    status:'new',
    source:'website'
  };
}

async function createLead(lead){
  if(!window.lwsSupabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const payload=cleanLead(lead);
  if(!payload.name || !payload.phone || !payload.message){
    throw new Error('REQUIRED_FIELDS_MISSING');
  }

  const rpcPayload={
    p_name:payload.name,
    p_phone:payload.phone,
    p_email:payload.email,
    p_business_name:payload.business_name,
    p_service:payload.service,
    p_budget:payload.budget,
    p_message:payload.message,
    p_preferred_contact:payload.preferred_contact,
    p_language:payload.language
  };

  // Preferred path: server-side RPC. V2.8.1 returns text so it works
  // whether the legacy leads.id column is bigint or uuid.
  const rpcResult=await window.lwsSupabase.rpc('submit_public_lead',rpcPayload);
  if(!rpcResult.error) return rpcResult.data;

  // Safe fallback for stale PostgREST schema cache or delayed RPC discovery.
  // Important: no .select() is used, so public SELECT access is not required.
  const rpcMessage=String(rpcResult.error.message||'').toLowerCase();
  const canFallback=rpcMessage.includes('function') || rpcMessage.includes('schema cache') || rpcMessage.includes('submit_public_lead');
  if(!canFallback) throw rpcResult.error;

  const {error}=await window.lwsSupabase.from('leads').insert(payload);
  if(error) throw error;
  return true;
}

async function getLeads(){
  if(!window.lwsSupabase) return [];
  const {data,error}=await window.lwsSupabase.from('leads').select('*').order('created_at',{ascending:false});
  if(error) throw error;
  return data||[];
}

async function updateLeadStatus(id,status){
  if(!LEAD_STATUSES.includes(status)) throw new Error('INVALID_STATUS');
  const {error}=await window.lwsSupabase.from('leads').update({status,updated_at:new Date().toISOString()}).eq('id',id);
  if(error) throw error;
}

async function deleteLead(id){
  const {error}=await window.lwsSupabase.from('leads').delete().eq('id',id);
  if(error) throw error;
}
