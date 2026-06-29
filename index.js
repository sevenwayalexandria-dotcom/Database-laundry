const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const { createClient } = require('@supabase/supabase-js');
const mime = require('mime-types');
const express = require('express');

// --- SERVER EXPRESS UNTUK RENDER ---
const app = express();
const port = process.env.PORT || 3000;
app.get('/', (req, res) => res.send('Bot WA Auto-Saver is Running!'));
app.listen(port, () => console.log(`Server web berjalan di port ${port}`));

// --- KONFIGURASI SUPABASE ---
// Ingat: Nanti ganti dengan URL & Key Anda, atau gunakan Environment Variable di Render
const supabaseUrl = process.env.SUPABASE_URL || 'https://qxktiecapzvotmqsambn.supabase.co';
const supabaseKey = process.env.SUPABASE_KEY || 'sb_publishable_Z165-t7yto8ntDGkbdw-jg_aPzTHsuY';
const supabase = createClient(https://qxktiecapzvotmqsambn.supabase.co, sb_publishable_Z165-t7yto8ntDGkbdw-jg_aPzTHsuY);

// --- INISIALISASI WA BOT ---
const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
        // Argumen ini WAJIB untuk berjalan di Docker / Server Render
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    }
});

client.on('qr', (qr) => {
    qrcode.generate(qr, { small: true });
    console.log('==> SILAKAN SCAN QR CODE INI MENGGUNAKAN WA ANDA <==');
});

client.on('ready', () => {
    console.log('Bot WA sudah siap dan berjalan!');
});

client.on('message', async (msg) => {
    if (msg.from.endsWith('@g.us')) {
        if (msg.hasMedia) {
            const media = await msg.downloadMedia();
            if (media && media.mimetype.startsWith('image/')) {
                console.log('Memproses gambar baru...');
                
                const dateObj = new Date();
                const dateString = dateObj.toISOString().split('T')[0];
                
                const ext = mime.extension(media.mimetype);
                const filename = `img_${Date.now()}.${ext}`;
                const filePath = `${dateString}/${filename}`;
                
                const buffer = Buffer.from(media.data, 'base64');

                try {
                    // Upload ke Storage
                    const { error: storageError } = await supabase.storage
                        .from('wa-media')
                        .upload(filePath, buffer, { contentType: media.mimetype, upsert: false });

                    if (storageError) throw storageError;

                    const { data: publicUrlData } = supabase.storage
                        .from('wa-media').getPublicUrl(filePath);
                    const mediaUrl = publicUrlData.publicUrl;

                    // Simpan ke Database
                    const { error: dbError } = await supabase.from('group_media').insert([{
                        date: dateString,
                        group_id: msg.from,
                        sender: msg.author || msg.from,
                        caption: msg.body || '',
                        media_url: mediaUrl
                    }]);

                    if (dbError) throw dbError;
                    console.log(`[Berhasil] Gambar dari ${msg.author} tersimpan!`);
                } catch (error) {
                    console.error('Error saat menyimpan:', error);
                }
            }
        }
    }
});

client.initialize();
