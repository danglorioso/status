export interface Project {
    key: string;
    name: string;
    /** Name used where space is tight. */
    short: string;
    url: string;
    favicon?: string;
    /** Project this belongs to, when a project has several systems. Keep its systems next to each other. */
    group?: string;
    /** Name of the system within its group. */
    part?: string;
    /** Shown on the page but not monitored. */
    comingSoon?: boolean;
    /** Neither shown nor monitored. */
    disabled?: boolean;
    description?: string;
    links?: { label: string; url: string }[];
    check?: {
        /** Address to check when it differs from the one people visit. */
        url?: string;
        /** Minutes between checks, for addresses that cost something to call. Every run when omitted. */
        every?: number;
        /** Exact HTTP status a healthy reply has. Also makes a redirect count as a failure. */
        status?: number;
        /** Text the page must contain to count as up. */
        expect?: string;
        /** Text that means the reply is broken even though it arrived. */
        reject?: string;
        /** Image on the same domain to load when Cloudflare challenges the monitor at the page itself. */
        asset?: string;
        /** Live feeds the trigger checks instead of `url`. All must send data. Failures never say which one. */
        feeds?: string[];
    };
}

export const projects: Project[] = [
    {
        name: 'DG Portfolio',
        url: 'https://danglorioso.com/',
        key: 'portfolio',
        short: 'Portfolio',
        check: { expect: 'Dan Glorioso' },
        favicon: 'https://danglorioso.com/favicon.svg',
        description: 'My personal portfolio website showcasing my projects, skills, and experience. Built in Astro.',
        links: [
            { label: 'View Portfolio', url: 'https://danglorioso.com/' },
            { label: 'Contact', url: 'https://danglorioso.com/contact' }
        ]
    },
    {
        name: 'Demo Playground',
        url: 'https://demo.danglorioso.com',
        key: 'demo',
        short: 'Demo Playground',
        check: { expect: 'Dan Glorioso' },
        favicon: 'https://demo.danglorioso.com/favicon.svg',
        description: 'A collection of interactive demos for me to experiment with new web technologies I\'ve discovered.',
        links: [
            { label: 'Explore Demos', url: 'https://demo.danglorioso.com' },
            { label: 'Source Code', url: 'https://github.com/danglorioso/demo' }
        ]
    },
    {
        name: 'Under 30 VSCode Extension',
        url: 'https://danglorioso.com/under-30',
        key: 'under-30',
        short: 'Under 30',
        check: { expect: 'itemName=DanGlorioso.under-30' },
        favicon: 'https://danglorioso.gallerycdn.vsassets.io/extensions/danglorioso/under-30/1.1.1/1736747102401/Microsoft.VisualStudio.Services.Icons.Default',
        description: 'A VSCode extension that helps developers maintain good coding standards by limiting function lengths to set thresholds.',
        links: [
            { label: 'Install Extension', url: 'https://danglorioso.com/under-30' },
            { label: 'Learn More', url: 'https://danglorioso.com/projects/under-30' }
        ]
    },
    {
        name: 'Header Hero VSCode Extension',
        url: 'https://danglorioso.com/header-hero',
        key: 'header-hero',
        short: 'Header Hero',
        check: { expect: 'itemName=DanGlorioso.header-hero' },
        favicon: 'https://danglorioso.gallerycdn.vsassets.io/extensions/danglorioso/header-hero/1.0.2/1722298594849/Microsoft.VisualStudio.Services.Icons.Default',
        description: 'A VSCode extension that automatically generates smart and customizable headers for your code files with various styles.',
        links: [
            { label: 'Install Extension', url: 'http://danglorioso.com/header-hero' },
            { label: 'Learn More', url: 'https://danglorioso.com/projects/header-hero' }
        ]
    },
    {
        name: 'METAR Decoder',
        url: 'https://metar.danglorioso.com',
        key: 'metar',
        short: 'METAR Decoder Website',
        group: 'METAR Decoder',
        part: 'Website',
        check: { expect: 'METAR' },
        favicon: 'https://metar.danglorioso.com/favicon.ico',
        description: 'Aviation weather tool that decodes METAR reports into human-readable format with hover-over tooltips.',
        links: [
            { label: 'Decode METAR', url: 'https://metar.danglorioso.com' }
        ]
    },
    {
        name: 'METAR Decoder Live Weather',
        url: 'https://metar.danglorioso.com',
        key: 'metar-weather',
        short: 'METAR Decoder Live Weather',
        group: 'METAR Decoder',
        part: 'Live Weather',
        check: { url: 'https://metar.danglorioso.com/api/fetchMetar?icao=KBOS', every: 30, expect: 'rawOb' }
    },
    {
        name: 'ParkQuest - National Park Tracker',
        url: 'https://parkquest.me',
        key: 'parkquest',
        short: 'ParkQuest Website',
        group: 'ParkQuest',
        part: 'Website',
        check: { expect: 'ParkQuest' },
        favicon: 'https://parkquest.me/favicon.ico',
        description: 'A web app for tracking the US National Parks you\'ve visited.',
        links: [
            { label: 'Sign up for free', url: 'https://parkquest.me' },
            { label: 'Learn more', url: 'https://parkquest.me/#about'}
        ]
    },
    // A signed-out request must be answered 401 by the API itself. The app loses its sign-in on a redirect.
    {
        name: 'ParkQuest iPhone App',
        url: 'https://parkquest.me',
        key: 'parkquest-app',
        short: 'ParkQuest iPhone App',
        group: 'ParkQuest',
        part: 'iPhone App',
        check: { url: 'https://www.parkquest.me/api/feed', every: 30, status: 401, expect: 'Unauthorized' }
    },
    {
        name: 'ParkQuest Sign-in',
        url: 'https://parkquest.me',
        key: 'parkquest-signin',
        short: 'ParkQuest Sign-in',
        group: 'ParkQuest',
        part: 'Sign-in',
        check: { url: 'https://clerk.parkquest.me/v1/environment', expect: 'auth_config' }
    },
    {
        name: 'ADS-B Live Flight Map',
        url: 'https://flights.danglorioso.com',
        key: 'flights',
        short: 'Flight Map',
        group: 'Flight Tracker',
        part: 'Live Map',
        check: { expect: 'ADS-B' },
        favicon: 'https://flights.danglorioso.com/favicon.ico',
        description: 'A self-hosted real-time ADS-B flight tracking system that runs on a Raspberry Pi, decodes aircraft broadcast signals, and streams live telemetry data to a browser-based interactive map via WebSocket.',
        links: [
            { label: 'View Live Map', url: 'https://flights.danglorioso.com' },
            { label: 'Source Code', url: 'https://github.com/danglorioso/absb-map' }
        ]
    },
    {
        name: 'Flight Receivers',
        url: 'https://flights.danglorioso.com',
        key: 'receivers',
        short: 'Flight Receivers',
        group: 'Flight Tracker',
        part: 'Receivers',
        check: { feeds: ['wss://kaye1.danglorioso.com', 'wss://kbos169.danglorioso.com'] },
        description: 'Receivers that stream live aircraft positions to the flight map. Counts as up only when all of them are sending data.',
        links: [
            { label: 'View Live Map', url: 'https://flights.danglorioso.com' }
        ]
    },
    {
        name: 'Contrails - 3D Flight Map',
        url: 'https://contrails.danglorioso.com',
        key: 'contrails',
        short: 'Contrails',
        check: { expect: 'Contrails' },
        favicon: 'https://contrails.danglorioso.com/favicon.ico',
        description: 'A 3D map of all the flights I\'ve taken.',
        links: [
            { label: 'View Map', url: 'https://contrails.danglorioso.com' },
            { label: 'Source Code', url: 'https://github.com/danglorioso/contrails' }
        ]
    },
    {
        name: 'Logbook - Digital Flight Simulator Log',
        url: 'https://logbook.danglorioso.com',
        key: 'logbook',
        short: 'Logbook Website',
        group: 'Logbook',
        part: 'Website',
        check: { expect: 'Logbook' },
        favicon: 'https://logbook.danglorioso.com/favicon.ico',
        description: 'A social network for flight sim enthusiasts to share their flights with other pilots',
        links: [
            { label: 'Visit Logbook', url: 'https://logbook.danglorioso.com' },
            { label: 'View Public Flights', url: 'https://logbook.danglorioso.com/public' },
            { label: 'Sign up for free', url: 'https://logbook.danglorioso.com/register' }
        ]
    },
    {
        name: 'Logbook Flight Log',
        url: 'https://logbook.danglorioso.com',
        key: 'logbook-api',
        short: 'Logbook Flight Log',
        group: 'Logbook',
        part: 'Flight Log',
        check: { url: 'https://logbook.danglorioso.com/api/flights', every: 60, status: 401, expect: 'Unauthorized' }
    },
    {
        name: 'Logbook Sign-in',
        url: 'https://logbook.danglorioso.com',
        key: 'logbook-signin',
        short: 'Logbook Sign-in',
        group: 'Logbook',
        part: 'Sign-in',
        check: { url: 'https://optimal-crane-6.clerk.accounts.dev/v1/environment', expect: 'auth_config' }
    },
    {
        name: 'Scott Glorioso Site',
        url: 'https://scottglorioso.com',
        key: 'scott',
        short: 'Scott Glorioso',
        check: { asset: '/favicon.ico', expect: 'Scott Glorioso' },
        favicon: 'https://scottglorioso.com/favicon.ico',
        description: 'Professional musician website featuring album, song, and performance details with a modern, scalable design.',
        links: [
            { label: 'Visit', url: 'https://scottglorioso.com' },
        ]
    },
    {
        name: 'Comedy on the Loose Site',
        url: 'https://comedyontheloose.com',
        key: 'cotl',
        short: 'Comedy on the Loose',
        check: { asset: '/favicon.ico', expect: 'Comedy on the Loose' },
        favicon: 'https://comedyontheloose.com/favicon.ico',
        description: 'Official website for sketch comedy TV show Comedy on the Loose, featuring episode links, sketches, and airing schedules.',
        links: [
            { label: 'Visit COTL', url: 'https://comedyontheloose.com' }
        ]
    },
    {
        name: 'Headers',
        url: 'https://headers.danglorioso.com',
        key: 'headers',
        short: 'Headers',
        check: { expect: 'Header Templates' },
        favicon: 'https://headers.danglorioso.com/favicon.ico',
        description: 'A collection of copy-and-paste-ready documentation templates from my VSCode Extension: Header Hero.',
        links: [
            { label: 'Visit Headers', url: 'https://headers.danglorioso.com/' }
        ]
    },
    {
        name: 'Plane Compare',
        url: 'https://planes.danglorioso.com',
        key: 'planes',
        short: 'Plane Compare',
        favicon: 'https://planes.danglorioso.com/favicon.ico',
        comingSoon: true,
        description: 'Comprehensive aircraft comparison tool to compare specifications, performance, and features of different aircraft models.',
        links: [
            { label: 'Coming Soon', url: 'https://planes.danglorioso.com/compare' },
            { label: 'Other Aviation Tools', url: 'https://metar.danglorioso.com' },
            { label: 'Other Aviation Apps', url: 'https://logbook.danglorioso.com' }
        ]
    },
    {
        name: 'Tally - Receipt Splitter',
        url: 'https://tally.danglorioso.com',
        key: 'tally',
        short: 'Tally',
        check: { expect: 'Receipt Splitter' },
        favicon: 'https://tally.danglorioso.com/favicon.ico',
        description: 'A receipt and expense splitter that reads uploaded receipts with OCR.',
        links: [
            { label: 'Split a Receipt', url: 'https://tally.danglorioso.com' },
            { label: 'Source Code', url: 'https://github.com/danglorioso/tally' }
        ]
    },
    {
        name: 'TA Grading Assignment Generator',
        url: 'https://ta.danglorioso.com',
        key: 'ta-grading',
        short: 'TA Grading',
        check: { expect: 'Grading Assignment Generator' },
        favicon: 'https://ta.danglorioso.com/favicon.ico',
        description: 'Splits student submissions fairly among a group of graders. Built while leading grading for CS 160 Algorithms at Tufts.',
        links: [
            { label: 'Generate Assignments', url: 'https://ta.danglorioso.com' },
            { label: 'Source Code', url: 'https://github.com/danglorioso/ta-grading' }
        ]
    },
    {
        name: 'JumboCode Rankings',
        url: 'https://jumbocode.danglorioso.com',
        key: 'jumbocode',
        short: 'JumboCode Rankings Website',
        group: 'JumboCode Rankings',
        part: 'Website',
        check: { expect: 'JumboCode Team Compare' },
        favicon: 'https://jumbocode.danglorioso.com/favicon.ico',
        description: 'Ranks the 2025-2026 JumboCode teams by their contributions on GitHub.',
        links: [
            { label: 'View Rankings', url: 'https://jumbocode.danglorioso.com' },
            { label: 'Source Code', url: 'https://github.com/danglorioso/jc-mog' }
        ]
    },
    // Teams whose count can't be read are reported as 0 in an otherwise normal reply.
    {
        name: 'JumboCode Rankings Team Counts',
        url: 'https://jumbocode.danglorioso.com',
        key: 'jumbocode-counts',
        short: 'JumboCode Team Counts',
        group: 'JumboCode Rankings',
        part: 'Team Counts',
        check: { url: 'https://jumbocode.danglorioso.com/api/commits', every: 60, expect: '"commits":', reject: '"commits":0' }
    },
    // The TV app's server, which has no page of its own. Without the app's token it must answer 401.
    {
        name: 'Fantasy Scoreboard',
        url: 'https://github.com/danglorioso/fantasy-scoreboard',
        key: 'fantasy',
        short: 'Fantasy Scoreboard',
        check: { url: 'https://fantasy.danglorioso.com/espn/check', every: 30, status: 401, expect: 'bad token' },
        description: 'A floating TV scoreboard for live fantasy football scores.',
        links: [
            { label: 'Source Code', url: 'https://github.com/danglorioso/fantasy-scoreboard' }
        ]
    },
    // Loading the start page is free of side effects. Only its button creates a demo database.
    {
        name: 'Massachusetts History Day Dashboard Demo',
        url: 'https://mhd.danglorioso.com',
        key: 'mhd',
        short: 'MHD Dashboard Demo',
        check: { url: 'https://mhd.danglorioso.com/demo/start', every: 30, expect: 'Massachusetts History Day' },
        favicon: 'https://mhd.danglorioso.com/favicon.png',
        description: 'Demo of the Massachusetts History Day data dashboard, built with JumboCode.',
        links: [
            { label: 'Try the Demo', url: 'https://mhd.danglorioso.com' }
        ]
    },
    {
        name: 'Track Record Upload',
        url: 'https://track.danglorioso.com',
        key: 'track',
        short: 'Track Records',
        check: { expect: 'Track Results' },
        favicon: 'https://track.danglorioso.com/favicon.ico',
        description: 'A smart web application that automatically detects, parses, and standardizes track meet results into clean CSV reports for data analysis.',
        links: [
            { label: 'Visit project', url: 'https://track.danglorioso.com' }
        ]
    },
    {
        name: 'Lyrics - Hooked On',
        url: 'https://lyrics.danglorioso.com',
        key: 'lyrics',
        disabled: true,
        short: 'Lyrics Website',
        group: 'Lyrics',
        part: 'Website',
        check: { expect: 'Lyric Search' },
        favicon: 'https://lyrics.danglorioso.com/favicon.ico',
        description: 'Lyric search tool that lets you select an artist and search for specific keywords across their entire discography.',
        links: [
            { label: 'Visit project', url: 'https://lyrics.danglorioso.com' }
        ]
    },
    {
        name: 'Lyrics Search',
        url: 'https://lyrics.danglorioso.com',
        key: 'lyrics-search',
        disabled: true,
        short: 'Lyrics Search',
        group: 'Lyrics',
        part: 'Search',
        check: { url: 'https://lyrics.danglorioso.com/api/search-genius?q=beatles', every: 60, expect: '"hits"' }
    },
    {
        name: 'Departure Board',
        url: 'https://board.danglorioso.com',
        key: 'board',
        short: 'Departure Board',
        favicon: 'https://board.danglorioso.com/favicon.ico',
        comingSoon: true,
        description: 'Real-time flight departure board displaying live airport information.',
        links: [
            { label: 'Coming Soon', url: 'https://board.danglorioso.com' },
            { label: 'Other Aviation Tools', url: 'https://metar.danglorioso.com' },
            { label: 'Other Aviation Apps', url: 'https://logbook.danglorioso.com' }
        ]
    },
    {
        name: 'Dan\'s Pictures',
        url: 'https://pics.danglorioso.com',
        key: 'pics',
        short: 'Pictures',
        check: { expect: 'Dan Glorioso' },
        favicon: 'https://pics.danglorioso.com/favicon.ico',
        description: 'Personal photography portfolio showcasing my work, complete with Exif metadata.',
        links: [
            { label: 'View Gallery', url: 'https://pics.danglorioso.com' }
        ]
    },
    {
        name: 'Tailwind Color Matcher',
        url: 'https://colors.danglorioso.com',
        key: 'colors',
        short: 'Color Matcher',
        check: { expect: 'Tailwind Color Match' },
        favicon: 'https://colors.danglorioso.com/_app/immutable/assets/favicon.798REKe6.svg',
        description: 'A tool for finding and matching Tailwind CSS colors using CIELAB ΔE* distance metrics.',
        links: [
            { label: 'View Color Matcher', url: 'https://colors.danglorioso.com' }
        ]
    },
    {
        name: 'Status Page',
        url: 'https://status.danglorioso.com',
        key: 'status',
        short: 'Status Page',
        check: { expect: 'System Status' },
        favicon: 'https://status.danglorioso.com/favicon.ico',
        description: 'Real-time status monitoring dashboard for all my projects and services.',
        links: [
            { label: 'View Status', url: 'https://status.danglorioso.com' }
        ]
    },
]
