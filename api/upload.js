const axios = require('axios');
const FormData = require('form-data');

async function getTenantAccessToken() {
  const response = await axios.post(
    'https://open.feishu.cn/open-apis/authen/v1/tenant_access_token',
    {
      app_id: process.env.FEISHU_APP_ID,
      app_secret: process.env.FEISHU_APP_SECRET
    }
  );
  return response.data.tenant_access_token;
}

async function uploadToFeishu(token, fileUrl, fileName, parentNode, fileSize) {
  const fileResponse = await axios.get(fileUrl, { responseType: 'arraybuffer' });
  const fileBuffer = Buffer.from(fileResponse.data);

  const form = new FormData();
  form.append('file_name', fileName);
  form.append('parent_type', 'explorer');
  form.append('parent_node', parentNode);
  form.append('size', fileSize || fileBuffer.length);
  form.append('file', fileBuffer, fileName);

  const response = await axios.post(
    'https://open.feishu.cn/open-apis/drive/v1/files/upload_all',
    form,
    {
      headers: {
        'Authorization': `Bearer ${token}`,
        ...form.getHeaders()
      }
    }
  );

  return response.data;
}

export default async function handler(req, res) {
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
    const { file_url, file_name, parent_node, file_size } = req.body;

    if (!file_url || !file_name || !parent_node) {
      return res.status(400).json({ success: false, error: 'Missing required parameters' });
    }

    const token = await getTenantAccessToken();
    const uploadResult = await uploadToFeishu(token, file_url, file_name, parent_node, file_size);

    if (uploadResult.code !== 0) {
      return res.status(400).json({ success: false, error: uploadResult.msg });
    }

    const fileToken = uploadResult.data.file_token;
    const shareLink = `https://dcn4o5r6tr1v.feishu.cn/file/${fileToken}`;

    return res.status(200).json({
      success: true,
      file_token: fileToken,
      share_link: shareLink
    });

  } catch (error) {
    console.error('Error:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
}
