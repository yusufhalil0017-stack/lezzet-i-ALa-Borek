// Shop access is limited to the restaurant owner. Staff invitations are disabled.
Deno.serve((request) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  return Response.json({ error: 'STAFF_ACCESS_MANAGEMENT_DISABLED' }, { status: 403, headers });
});
