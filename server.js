const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');

const app = express();
const PORT = process.env.PORT || 3000;

// GHL API Configuration
const GHL_API_BASE = 'https://services.leadconnectorhq.com';
const GHL_API_KEY = process.env.GHL_API_KEY;
const PROXY_KEY = process.env.PROXY_KEY;

// Middleware
app.use(cors());
app.use(express.json());

// Auth middleware - validates proxy key from GPT
const authMiddleware = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing authorization header' });
  }
  const token = authHeader.split(' ')[1];
  if (token !== PROXY_KEY) {
    return res.status(403).json({ error: 'Invalid proxy key' });
  }
  next();
};

// Helper function to make GHL API requests
async function ghlRequest(endpoint, method = 'GET', body = null, locationId = null) {
  const headers = {
    'Authorization': `Bearer ${GHL_API_KEY}`,
    'Version': '2021-07-28',
    'Content-Type': 'application/json'
  };
  
  const options = { method, headers };
  if (body) options.body = JSON.stringify(body);
  
  const response = await fetch(`${GHL_API_BASE}${endpoint}`, options);
  const data = await response.json();
  
  if (!response.ok) {
    throw { status: response.status, message: data.message || 'GHL API Error', data };
  }
  return data;
}

// Root endpoint
app.get('/', (req, res) => {
  res.json({ status: 'GHL GPT Proxy is running', version: '1.0.0' });
});

// Apply auth to all /v1 routes
app.use('/v1', authMiddleware);

// ========== LOCATIONS ==========
app.get('/v1/locations', async (req, res) => {
  try {
    const data = await ghlRequest('/locations/search', 'GET');
    res.json(data);
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message, details: error.data });
  }
});

app.get('/v1/locations/:locationId', async (req, res) => {
  try {
    const data = await ghlRequest(`/locations/${req.params.locationId}`);
    res.json(data);
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message, details: error.data });
  }
});

// ========== CONTACTS ==========
app.get('/v1/contacts/search', async (req, res) => {
  try {
    const { locationId, query, limit } = req.query;
    let endpoint = `/contacts/?locationId=${locationId}`;
    if (query) endpoint += `&query=${encodeURIComponent(query)}`;
    if (limit) endpoint += `&limit=${limit}`;
    const data = await ghlRequest(endpoint);
    res.json(data);
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message, details: error.data });
  }
});

app.post('/v1/contacts', async (req, res) => {
  try {
    const data = await ghlRequest('/contacts/', 'POST', req.body);
    res.json(data);
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message, details: error.data });
  }
});

// ========== PIPELINES ==========
app.get('/v1/pipelines', async (req, res) => {
  try {
    const { locationId } = req.query;
    const data = await ghlRequest(`/opportunities/pipelines?locationId=${locationId}`);
    res.json(data);
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message, details: error.data });
  }
});

app.get('/v1/pipelines/:pipelineId/stages', async (req, res) => {
  try {
    const { locationId } = req.query;
    const data = await ghlRequest(`/opportunities/pipelines/${req.params.pipelineId}?locationId=${locationId}`);
    res.json(data.stages || data);
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message, details: error.data });
  }
});

// ========== OPPORTUNITIES ==========
app.get('/v1/opportunities/search', async (req, res) => {
  try {
    const { locationId, pipelineId, status, limit } = req.query;
    let endpoint = `/opportunities/search?locationId=${locationId}`;
    if (pipelineId) endpoint += `&pipelineId=${pipelineId}`;
    if (status) endpoint += `&status=${status}`;
    if (limit) endpoint += `&limit=${limit}`;
    const data = await ghlRequest(endpoint);
    res.json(data);
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message, details: error.data });
  }
});

app.post('/v1/opportunities', async (req, res) => {
  try {
    const data = await ghlRequest('/opportunities/', 'POST', req.body);
    res.json(data);
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message, details: error.data });
  }
});

// ========== WORKFLOWS ==========
app.get('/v1/workflows', async (req, res) => {
  try {
    const { locationId } = req.query;
    const data = await ghlRequest(`/workflows/?locationId=${locationId}`);
    res.json(data);
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message, details: error.data });
  }
});

app.get('/v1/workflows/:workflowId', async (req, res) => {
  try {
    const { locationId } = req.query;
    const data = await ghlRequest(`/workflows/${req.params.workflowId}?locationId=${locationId}`);
    res.json(data);
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message, details: error.data });
  }
});

// ========== MESSAGES ==========
app.post('/v1/messages/send', async (req, res) => {
  try {
    const { contactId, locationId, type, message } = req.body;
    const payload = { contactId, type, message };
    const data = await ghlRequest(`/conversations/messages`, 'POST', payload);
    res.json(data);
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message, details: error.data });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`GHL GPT Proxy running on port ${PORT}`);
});
