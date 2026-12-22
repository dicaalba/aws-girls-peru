const https = require('https');
const fs = require('fs');

function fetchUrl(url) {
    return new Promise((resolve, reject) => {
        https.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept-Language': 'en-US,en;q=0.9'
            }
        }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                if (res.statusCode !== 200) {
                    reject(new Error(`HTTP ${res.statusCode}: ${data.slice(0, 300)}`));
                } else {
                    resolve(data);
                }
            });
        }).on('error', reject);
    });
}

async function scrape() {
    // Preservar upcomingEvents (se gestionan manualmente)
    let existingData = { members: '1,700+', rating: '4.9', totalEvents: '50', upcomingEvents: [] };
    try {
        existingData = JSON.parse(fs.readFileSync('data.json', 'utf8'));
    } catch (e) {
        console.warn('No se pudo leer data.json, usando valores por defecto');
    }

    let members = existingData.members;
    let totalEvents = existingData.totalEvents;

    try {
        const html = await fetchUrl('https://www.meetup.com/aws-girls-peru/');

        // Extraer conteo de miembros: "1,763 members"
        const membersMatch = html.match(/([\d,]+)\s+members/);
        if (membersMatch) {
            members = membersMatch[1];
            console.log(`Miembros: ${members}`);
        } else {
            console.warn('No se encontro el conteo de miembros');
        }

        // Extraer total de eventos pasados del JSON embebido: "GroupEventConnection","totalCount":52
        // El mayor valor corresponde a los eventos pasados
        const eventCounts = [...html.matchAll(/"GroupEventConnection","totalCount":(\d+)/g)]
            .map(m => parseInt(m[1], 10));
        if (eventCounts.length > 0) {
            totalEvents = Math.max(...eventCounts).toString();
            console.log(`Total eventos: ${totalEvents}`);
        } else {
            console.warn('No se encontro el conteo de eventos');
        }
    } catch (e) {
        console.error('Error scraping pagina de Meetup:', e.message);
        console.log('Manteniendo valores existentes en data.json');
    }

    const data = {
        members,
        rating: existingData.rating || '4.9',
        totalEvents,
        upcomingEvents: existingData.upcomingEvents || [],
        lastUpdated: new Date().toISOString()
    };

    fs.writeFileSync('data.json', JSON.stringify(data, null, 2));
    console.log('data.json actualizado:', JSON.stringify(data, null, 2));
}

scrape().catch(e => { console.error('Error fatal:', e.message); process.exit(1); });
