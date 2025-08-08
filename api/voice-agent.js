import fetch from 'node-fetch';

const VOYAGE_API_KEY = process.env.VOYAGE_API_KEY;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Only POST method is allowed' });
    return;
  }

  const { user_query, resident_id } = req.body;

  if (!user_query || !resident_id) {
    res.status(400).json({ error: 'Missing user_query or resident_id in request body' });
    return;
  }

  try {
    // 1. Create embedding using Voyage.ai API
    const embedResponse = await fetch('https://api.voyage.ai/embed', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${VOYAGE_API_KEY}`,
      },
      body: JSON.stringify({
        input: user_query,
      }),
    });

    if (!embedResponse.ok) {
      const errorText = await embedResponse.text();
      throw new Error(`Voyage.ai embedding API error: ${errorText}`);
    }

    const embedData = await embedResponse.json();
    const embedding = embedData.embedding;

    // 2. Query Supabase for relevant reminders using embedding
    // Note: This assumes you have a 'reminders' table with vector search enabled.
    // Adjust the query as per your Supabase setup.

    const supabaseResponse = await fetch(`${SUPABASE_URL}/rest/v1/reminders?resident_id=eq.${resident_id}`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        embedding_vector: embedding
      }),
    });

    if (!supabaseResponse.ok) {
      const errorText = await supabaseResponse.text();
      throw new Error(`Supabase API error: ${errorText}`);
    }

    const reminders = await supabaseResponse.json();

    // 3. Return the reminders to the caller
    res.status(200).json({ reminders });

  } catch (error) {
    console.error('Error in voice-agent API:', error);
    res.status(500).json({ error: 'Internal server error', details: error.message });
  }
}