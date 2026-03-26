const axios = require('axios');
const FormData = require('form-data');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const { file_url, file_name } = req.body;

    if (!file_url) {
      return res.status(400).json({ success: false, error: 'file_url is required' });
    }

    const tokenRes = await axios.post('https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal', {
      app_id: process.env.FEISHU_APP_ID,
      app_secret: process.env.FEISHU_APP_SECRET
    });

    const accessToken = tokenRes.data.tenant_access_token;

    if (!accessToken) {
      return res.status(401).json({ success: false, error: 'Failed to get access token' });
    }

    const fileRes = await axios.get(file_url, { 
      responseType: 'arraybuffer',
      timeout: 30000
    });
    const fileBuffer = Buffer.from(fileRes.data);
    
    const fileName = file_name || file_url.split('/').pop().split('?')[0] || 'file';

    const formData = new FormData();
    formData.append('file_name', fileName);
    formData.append('parent_type', 'ccm_resource_open');
    formData.append('size', fileBuffer.length);
    formData.append('file', fileBuffer, fileName);

    const uploadRes = await axios.post('https://open.feishu.cn/open-apis/drive/v1/files/upload_all', formData, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        ...formData.getHeaders()
      },
      maxBodyLength: Infinity,
      maxContentLength: Infinity
    });

    const fileToken = uploadRes.data.data.file_token;

    if (!fileToken) {
      return res.status(500).json({ success: false, error: 'Upload failed' });
    }

    res.json({
      success: true,
      file_token: fileToken,
      share_url: `https://feishu.cn/file/${fileToken}`,
      file_name: fileName
    });

  } catch (error) {
    res.status(500).json({ success: false, error: error.response?.data?.msg || error.message });
  }
};
