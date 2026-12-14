const fs = require('fs').promises;
const axios = require('axios');
const { JSDOM } = require('jsdom');
const imageSize = require('image-size');

const axiosInstance = axios.create({
    timeout: 8000,
    maxRedirects: 5,
    headers: {
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Encoding': 'gzip, deflate, br',
        'Accept-Language': 'en-US,en;q=1',
        'Cache-Control': 'no-cache',
        'User-Agent': 'Mozilla/5.0 (compatible; PasskeysCrawler/1.0)'
    }
});

axiosInstance.interceptors.response.use(
    r => r,
    error => {
        const res = error.response;
        if (res && (res.status === 301 || res.status === 302)) {
            const redirectUrl = new URL(res.headers.location, res.config.url).href;
            return axiosInstance.get(redirectUrl, { timeout: 8000 });
        }
        return Promise.reject(error);
    }
);

const axiosIconsOptions = {
    timeout: 2000, maxRedirects: 5, validateStatus: (status) => {
        return status >= 200 && status < 300 || status == 403;
    }
};

const GOOGLE_FAVICON_SIZE = 128;

// Try Google's favicon service first. It answers 200 with the icon, or 404 with a generic globe when it has none.
async function saveGoogleFavicon(domain, debug = false) {
    const host = domain.replace(/^https?:\/\//, '').split('/')[0];
    const url = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=${GOOGLE_FAVICON_SIZE}`;
    try {
        const response = await axios.get(url, {
            responseType: 'arraybuffer',
            timeout: 5000,
            maxRedirects: 5,
            validateStatus: (status) => status === 200,
        });
        if (!String(response.headers['content-type'] ?? '').startsWith('image/') || response.data.length === 0) {
            return '';
        }
        await fs.mkdir('public/icons').catch(() => { });
        const iconPath = `icons/${domain}.png`;
        await fs.writeFile(`public/${iconPath}`, response.data);
        if (debug) console.log(`Google favicon saved to ${iconPath}`);
        return iconPath;
    } catch (error) {
        if (debug) {
            console.error(`No Google favicon for ${domain}:`, error.message);
        }
        return '';
    }
}

async function fetchDomainInfo(domain, debug = false) {
    const googleIconPath = await saveGoogleFavicon(domain, debug);

    try {
        const protocol = 'https://';
        const url = new URL(domain.startsWith('http') ? domain : protocol + domain);

        const wwwUrl = new URL(domain.startsWith('http') ? domain : protocol + 'www.' + domain);

        let response;
        try {
            response = await axiosInstance.get(url.href);
        } catch (error) {
            if (debug) {
                console.error('Error in the initial request', error);
            }

            // if the root domain is not accessible we fallback to www.
            response = await axiosInstance.get(wwwUrl.href);
        }

        const html = response.data;

        const dom = new JSDOM(html);
        const { document } = dom.window;

        const titleElement = document.querySelector('title');
        const title = titleElement ? titleElement.textContent : '';

        const descriptionElement = document.querySelector('meta[name="description"]')
            ?? document.querySelector('meta[name="Description"]')
            ?? document.querySelector('meta[property="og:description"]');
        const description = descriptionElement ? descriptionElement.getAttribute('content') : '';

        let iconPath = googleIconPath;
        // fall back to the icons declared by the page itself
        if (iconPath === '') {
            const icons = await getIcons(document, response.config.url, debug);

            const bestQualityIcon = await findBestAccessibleIcon(icons, debug);

            // save the icon locally
            if (bestQualityIcon !== null && bestQualityIcon !== '') {
                console.log("Fetching icon from:", bestQualityIcon);
                const response = await axiosInstance.get(bestQualityIcon, { responseType: 'arraybuffer' });
                const fileExtension = bestQualityIcon.split('.').pop();
                // if icon folder does not exist, create it
                await fs.mkdir('public/icons').catch(() => { });

                iconPath = `icons/${domain}.${fileExtension}`;
                await fs.writeFile(`public/${iconPath}`, response.data);
                if (debug) console.log(`Icon saved to ${iconPath}`);
            }
        }

        const wellKnownEndpoints = await getWellKnownEndpoints(url.hostname, debug);

        return {
            domain, // Add the domain to the output
            name: title,
            description,
            icon: iconPath,
            endpoints: wellKnownEndpoints,
        };
    } catch (error) {
        if (debug) {
            console.error(`Error fetching domain ${domain}:`, error);
        }

        return {
            domain,
            name: '',
            description: '',
            icon: googleIconPath,
            endpoints: { enroll: '', manage: '' },
        };
    }
}

async function getWellKnownEndpoints(baseUrl, debug = false) {
    const url = `https://${baseUrl}/.well-known/passkey-endpoints`;
    console.log("Fetching passkey endpoints from:", url);
    try {
        const response = await axiosInstance.get(url);
        return { enroll: response.data.enroll ?? '', manage: response.data.manage ?? '' };
    } catch (error) {
        if (debug) {
            console.error(`Error fetching well-known endpoints for domain ${baseUrl}:`, error);
        }
        return { enroll: '', manage: '' };
    }
}

async function getIcons(document, baseUrl, debug = false) {
    const icons = [];

    // Check the default favicon location
    icons.push(new URL('/favicon.ico', baseUrl).href);

    // Check for apple-touch-icon
    const appleTouchIcon = document.querySelector('link[rel="apple-touch-icon"]');
    if (appleTouchIcon) {
        const href = new URL(appleTouchIcon.getAttribute('href'), baseUrl).href;
        icons.push(href);
    }

    // Check for shortcut icon
    const shortcutIcon = document.querySelector('link[rel="shortcut icon"]');
    if (shortcutIcon) {
        const href = new URL(shortcutIcon.getAttribute('href'), baseUrl).href;
        icons.push(href);
    }

    // Check for icons in web app manifest
    const manifestElement = document.querySelector('link[rel="manifest"]');
    if (manifestElement && manifestElement.getAttribute('href')) {
        const manifestUrl = new URL(manifestElement.getAttribute('href'), baseUrl).href;
        try {
            const manifestResponse = await axios.get(manifestUrl, axiosIconsOptions);
            const manifest = manifestResponse.data;
            if (manifest && manifest.icons && Array.isArray(manifest.icons)) {
                for (const icon of manifest.icons) {
                    if (icon.src) {
                        const href = new URL(icon.src, manifestUrl).href;
                        icons.push(href);
                    }
                }
            }
        } catch (error) {
            if (debug) {
                console.error(`Error fetching manifest for domain ${baseUrl}:`, error);
            }
        }
    }

    // Check for other icons, including programmatically injected ones
    const iconElements = Array.from(document.querySelectorAll('link[rel^="icon"]'));
    for (const icon of iconElements) {
        const href = new URL(icon.getAttribute('href'), baseUrl).href;
        icons.push(href);
    }

    return icons;
}

async function findBestAccessibleIcon(icons, debug = false) {
    if (!icons || icons.length === 0) {
        return null;
    }

    let bestIcon = null;
    let bestIconSize = 0;

    for (const icon of icons) {
        try {
            const response = await axios.head(icon);
            if (response.status === 200) {
                const { size } = await getIconSize(icon, debug);
                if (size > bestIconSize) {
                    bestIcon = icon;
                    bestIconSize = size;
                }
            }
        } catch (error) {
            if (debug) {
                console.error(`Error accessing icon ${icon}:`, error);
            }
        }
    }

    // If no accessible icon is found, return the URL of the first icon
    return bestIcon || '';
}

async function getIconSize(iconUrl, debug = false) {
    try {
        const response = await axios.get(iconUrl, { responseType: 'arraybuffer', ...axiosIconsOptions });
        const buffer = Buffer.from(response.data, 'binary');
        const dimensions = imageSize(buffer);
        const size = dimensions.width * dimensions.height;
        return { size, width: dimensions.width, height: dimensions.height };
    } catch (error) {
        if (debug) {
            console.error(`Error retrieving icon size for ${iconUrl}:`, error);
        }
        throw new Error(`Failed to retrieve icon size for ${iconUrl}`);
    }
}

const CONCURRENCY = 8;

async function processDomains(inputFile, outputFile, debug = false) {
    const data = await fs.readFile(inputFile, 'utf8');
    const domains = JSON.parse(data);

    // Results are stored by index so the output order matches the input order
    const results = new Array(domains.length);
    let nextIndex = 0;

    async function worker() {
        while (nextIndex < domains.length) {
            const index = nextIndex++;
            const domain = domains[index];
            try {
                const result = await fetchDomainInfo(domain, debug);
                console.log(domain, result);
                if (result) {
                    results[index] = result;
                }
            } catch (error) {
                console.error(`Error fetching domain ${domain}:`, error);
            }
        }
    }

    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, domains.length) }, worker));

    const jsonOutput = JSON.stringify(results.filter(Boolean), null, 2);
    await fs.writeFile(outputFile, jsonOutput);
    console.log(`Output written to ${outputFile}`);
}

const inputFile = '../resources/compatible-domains.json';
const outputFile = 'public/domains.json';
const debug = process.argv.includes('--debug');

(async () => {
    try {
        await processDomains(inputFile, outputFile, debug);
    } catch (error) {
        console.error('Error processing domains:', error);
        process.exit(1);
    }
})();
