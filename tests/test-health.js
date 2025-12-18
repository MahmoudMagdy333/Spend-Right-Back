const axios = require('axios');

async function testHealth() {
  try {
    const res = await axios.get('http://localhost:3000/health');
    console.log('Status:', res.status);
    console.log('Body:', res.data);
  } catch (err) {
    console.error('Request failed:', err.message);
    if (err.response) console.error('Response:', err.response.status, err.response.data);
  }
}

testHealth();
