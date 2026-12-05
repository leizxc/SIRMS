export default async function handler(request, response) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return response.status(405).json({ error: "Method not allowed." });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const publishableKey =
    process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;

  if (!supabaseUrl || !serviceRoleKey || !publishableKey) {
    return response.status(500).json({ error: "Username login is not configured." });
  }

  const username = String(request.body?.username || "").trim().replace(/^@+/, "");
  const password = String(request.body?.password || "");
  if (!username || !password || username.length > 80 || password.length > 1024) {
    return response.status(400).json({ error: "Enter your username and password." });
  }

  try {
    const safeUsername = username.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
    const profileUrl = new URL(`${supabaseUrl.replace(/\/$/, "")}/rest/v1/users`);
    profileUrl.search = new URLSearchParams({
      select: "email",
      username: `eq."${safeUsername}"`,
      limit: "1",
    }).toString();

    const profileResponse = await fetch(profileUrl, {
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
      },
    });
    if (!profileResponse.ok) throw new Error("Could not look up the account.");

    const profiles = await profileResponse.json();
    const email = profiles[0]?.email;
    if (!email) {
      return response.status(401).json({ error: "Invalid username or password." });
    }

    const authResponse = await fetch(
      `${supabaseUrl.replace(/\/$/, "")}/auth/v1/token?grant_type=password`,
      {
        method: "POST",
        headers: {
          apikey: publishableKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      },
    );

    if (!authResponse.ok) {
      return response.status(401).json({ error: "Invalid username or password." });
    }

    const auth = await authResponse.json();
    return response.status(200).json({
      access_token: auth.access_token,
      refresh_token: auth.refresh_token,
    });
  } catch (error) {
    console.error("Username login failed:", error);
    return response.status(500).json({ error: "Unable to sign in right now." });
  }
}
