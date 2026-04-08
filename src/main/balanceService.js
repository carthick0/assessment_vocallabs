const deepgramConfig = require("../../config/deepgram.config");

async function requestJson(url, options = {}) {
  const response = await fetch(url, options);
  const text = await response.text();

  let payload = {};
  try {
    payload = text ? JSON.parse(text) : {};
  } catch {
    payload = { raw: text };
  }

  if (!response.ok) {
    const message = payload.err_msg || payload.error?.message || payload.message || `Request failed with ${response.status}`;
    throw new Error(message);
  }

  return payload;
}

function getDeepgramKey(settings = {}) {
  return settings.deepgramApiKey || deepgramConfig.deepgramApiKey || "";
}

async function fetchDeepgramModels(settings = {}) {
  const apiKey = getDeepgramKey(settings);
  if (!apiKey) {
    return [];
  }

  const payload = await requestJson("https://api.deepgram.com/v1/models", {
    headers: {
      Authorization: `Token ${apiKey}`
    }
  });

  const grouped = new Map();

  for (const entry of payload.stt || []) {
    if (!entry.canonical_name || !entry.streaming) {
      continue;
    }

    if (!grouped.has(entry.canonical_name)) {
      grouped.set(entry.canonical_name, {
        id: entry.canonical_name,
        name: entry.name || entry.canonical_name,
        languages: new Set(entry.languages || [])
      });
    } else {
      for (const language of entry.languages || []) {
        grouped.get(entry.canonical_name).languages.add(language);
      }
    }
  }

  return [...grouped.values()]
    .map((model) => {
      const languages = [...model.languages].sort();
      if ((model.id.startsWith("nova-2") || model.id.startsWith("nova-3")) && !languages.includes("multi")) {
        languages.push("multi");
      }
      return {
        id: model.id,
        name: model.name,
        languages
      };
    })
    .sort((left, right) => left.id.localeCompare(right.id));
}

async function fetchDeepgramBalance(settings = {}) {
  const apiKey = getDeepgramKey(settings);
  if (!apiKey) {
    return {
      available: false,
      provider: "Deepgram",
      message: "Add a Deepgram API key in config/deepgram.config.js or in the app settings."
    };
  }

  const projectsPayload = await requestJson("https://api.deepgram.com/v1/projects", {
    headers: {
      Authorization: `Token ${apiKey}`
    }
  });

  const project = (projectsPayload.projects || [])[0];
  if (!project?.project_id) {
    return {
      available: false,
      provider: "Deepgram",
      message: "No Deepgram project was returned for this API key."
    };
  }

  const balancesPayload = await requestJson(`https://api.deepgram.com/v1/projects/${project.project_id}/balances`, {
    headers: {
      Authorization: `Token ${apiKey}`
    }
  });

  const balances = balancesPayload.balances || [];
  const totalAmount = balances.reduce((sum, balance) => sum + Number(balance.amount || 0), 0);
  const currency = balances.find((balance) => balance.units)?.units || "USD";

  return {
    available: true,
    provider: "Deepgram",
    projectId: project.project_id,
    projectName: project.name || "Default Project",
    totalAmount,
    currency,
    balanceCount: balances.length
  };
}

async function fetchGroqModels(apiKey) {
  if (!apiKey) {
    return [];
  }

  const payload = await requestJson("https://api.groq.com/openai/v1/models", {
    headers: {
      Authorization: `Bearer ${apiKey}`
    }
  });

  return (payload.data || [])
    .filter((entry) => entry.object === "model")
    .map((entry) => ({
      id: entry.id,
      name: entry.id
    }))
    .sort((left, right) => left.id.localeCompare(right.id));
}

async function fetchGroqBalance(apiKey) {
  if (!apiKey) {
    return {
      available: false,
      provider: "Groq",
      message: "Add a Groq API key to validate access."
    };
  }

  const models = await fetchGroqModels(apiKey);

  return {
    available: false,
    provider: "Groq",
    modelCount: models.length,
    message: "Groq does not expose a public billing balance endpoint, so the app shows key validity and model access instead."
  };
}

module.exports = {
  fetchDeepgramBalance,
  fetchDeepgramModels,
  fetchGroqBalance,
  fetchGroqModels,
  getDeepgramKey
};
