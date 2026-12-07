/**
 * Wembley PS P&C · Group Cards
 * ---------------------------------------------------------------
 * Digital group cards (teacher thank-yous, farewells, appreciation).
 * Families add a message from a link, no log-in. The P&C reviews the
 * messages, finalises the card and sends the recipient their own link.
 *
 * Files in this Apps Script project:
 *   Config.gs     constants, defaults, designs, wording   (this file)
 *   Data.gs       reading and writing the Sheet tabs
 *   Cards.gs      business rules: lifecycle, messages, tokens, rollover
 *   Web.gs        web pages (doGet) and the functions the pages call
 *   Setup.gs      the Sheet menu, Setup / repair, daily job, demo data
 *   Contribute.html  family page        Card.html  recipient card
 *   Admin.html       admin dashboard    Designs.html  shared card designs
 *   Common.html      shared brand styles and page helpers
 *
 * See README.md for setup, docs/ for the guides.
 */

const APP_VERSION = '1.0.0';
const SCHEMA_VERSION = 1;

/* ============================== Tabs and columns ============================== */

const SH = {
  CARDS: 'Cards',
  MESSAGES: 'Messages',
  CLASSES: 'Classes',
  OCCASIONS: 'Occasions',
  SETTINGS: 'Settings',
  LOG: 'Activity log',
};

// Columns are found by heading, never by position. Setup / repair adds any missing heading at the end.
const HEADERS = {
  [SH.CARDS]: ['Card ID', 'School year', 'Occasion', 'Class ID', 'Class name', 'Year level', 'Recipient name', 'Card title',
    'Invitation', 'Introduction', 'Closing message', 'Signed by', 'Design', 'Deadline', 'Status',
    'Contribute token', 'Recipient token', 'Demo', 'Created', 'Modified', 'Modified by',
    'Opened', 'Closed', 'Finalised', 'Archived', 'Messages deleted', 'Notes'],
  [SH.MESSAGES]: ['Message ID', 'Card ID', 'Display name', 'Message', 'Style', 'Status', 'Flags',
    'Submitted', 'Modified', 'Modified by', 'Original message', 'Submission ID', 'Device'],
  [SH.CLASSES]: ['Class ID', 'School year', 'Year level', 'Class name', 'Teacher name', 'Additional recipients',
    'Class rep', 'Class rep contact', 'Active', 'Notes', 'Created', 'Modified'],
  [SH.OCCASIONS]: ['Occasion', 'Card title', 'Invitation', 'Introduction', 'Closing message', 'Signed by',
    'Default design', 'Active', 'Notes'],
  [SH.SETTINGS]: ['Setting', 'Value', 'Help'],
  [SH.LOG]: ['Timestamp', 'User', 'Action', 'Card ID', 'Details', 'Level'],
};

// Columns that hold free text typed by families or admins. Stored as plain text so Sheets never
// turns "1/2" into a date or "=..." into a formula.
const TEXT_COLUMNS = {
  [SH.CARDS]: ['Card ID', 'School year', 'Class ID', 'Class name', 'Year level', 'Recipient name', 'Card title', 'Invitation',
    'Introduction', 'Closing message', 'Signed by', 'Contribute token', 'Recipient token', 'Notes'],
  [SH.MESSAGES]: ['Message ID', 'Card ID', 'Display name', 'Message', 'Original message', 'Submission ID', 'Device', 'Flags'],
  [SH.CLASSES]: ['Class ID', 'School year', 'Year level', 'Class name', 'Teacher name', 'Additional recipients',
    'Class rep', 'Class rep contact', 'Notes'],
  [SH.LOG]: ['Details'],
};

/* ============================== Lifecycle ============================== */

const STATUS = { DRAFT: 'Draft', OPEN: 'Open', CLOSED: 'Closed', FINAL: 'Finalised', ARCHIVED: 'Archived' };
const CARD_STATUSES = [STATUS.DRAFT, STATUS.OPEN, STATUS.CLOSED, STATUS.FINAL, STATUS.ARCHIVED];

// Every status change goes through one of these actions. The server refuses anything else.
const TRANSITIONS = {
  open: { from: [STATUS.DRAFT, STATUS.CLOSED], label: 'Open for messages' },
  close: { from: [STATUS.OPEN], label: 'Close' },
  finalise: { from: [STATUS.OPEN, STATUS.CLOSED], label: 'Finalise' },
  revise: { from: [STATUS.FINAL], label: 'Reopen for changes' },
  archive: { from: [STATUS.DRAFT, STATUS.OPEN, STATUS.CLOSED, STATUS.FINAL], label: 'Archive' },
  restore: { from: [STATUS.ARCHIVED], label: 'Restore from archive' },
};

const MSG = { VISIBLE: 'Visible', REVIEW: 'Needs review', HIDDEN: 'Hidden', REMOVED: 'Removed' };
const MSG_STATUSES = [MSG.VISIBLE, MSG.REVIEW, MSG.HIDDEN, MSG.REMOVED];

// Card content can only change in these statuses. Finalised and archived cards are locked.
const EDITABLE = [STATUS.DRAFT, STATUS.OPEN, STATUS.CLOSED];

/* ============================== Designs and message styles ============================== */

// Each design is drawn by Designs.html (CSS + SVG). Adding a design means adding it here and there.
const DESIGNS = [
  { key: 'pandc', name: 'P&C Bright', tagline: 'Thank you for a wonderful year',
    description: 'Our P&C flyer style: soft blue notes, bright name labels, yellow and sky-blue circles.' },
  { key: 'grow', name: 'Botanical', tagline: 'Thank you for helping us grow',
    description: 'Soft greens, leaves and a sprouting seedling. Warm and gentle.' },
  { key: 'celebrate', name: 'Celebration', tagline: 'Thank you for an amazing year',
    description: 'Bunting, confetti and bright colours. Fun and joyful.' },
  { key: 'difference', name: 'Contemporary', tagline: 'You made a difference',
    description: 'Clean, modern and understated, in P&C navy and cyan.' },
  { key: 'classic', name: 'Classic', tagline: 'With heartfelt thanks',
    description: 'Deep navy and gold with a fine frame. Elegant and timeless.' },
];
const DESIGN_KEYS = DESIGNS.map(d => d.key);

// Message "paper" colours families can choose. Each design tints them to suit (Designs.html).
const MESSAGE_STYLES = [
  { key: 'sun', name: 'Sunshine' },
  { key: 'sky', name: 'Sky' },
  { key: 'rose', name: 'Blossom' },
  { key: 'mint', name: 'Mint' },
  { key: 'lilac', name: 'Lavender' },
  { key: 'paper', name: 'Paper' },
];
const STYLE_KEYS = MESSAGE_STYLES.map(s => s.key);

/* ============================== Hard limits (cannot be raised in Settings) ============================== */

const LIMITS = {
  nameMax: 60,          // display name, absolute ceiling
  messageMax: 1500,     // message, absolute ceiling
  messageMin: 2,
  fieldMax: 1200,       // card intro / closing / invitation
  shortFieldMax: 120,   // names, titles
  tokenMinLength: 40,
  lockWaitMs: 20000,
};

/* ============================== Brand ============================== */

// Wembley PS P&C Brand Identity Guide v1.1 (Oct 2026). The guide wins if these ever differ.
const BRAND = {
  deepNavy: '#1E3D7A', navy: '#2E5AAC', cyan: '#3CADD4', lightCyan: '#7FCDE6', nearBlack: '#1A2744',
  midGrey: '#5A6A8A', paleBlue: '#DDE6F5', offWhite: '#F7F9FC', panelTint: '#F1F6FC', cyanTint: '#EAF6FB',
  // P&C information flyer accents (PC Flyer 2027 K-6)
  flyerPanel: '#EAF0FA', orange: '#F7955A', purple: '#A77FBB', pink: '#F07A84', yellow: '#F9CD49', sun: '#F8DF47', sky: '#60BAE8',
  headingFont: 'Nunito', bodyFont: 'Lato',
  headingStack: "'Nunito', 'Helvetica Neue', Helvetica, sans-serif",
  bodyStack: "'Lato', 'Helvetica Neue', Helvetica, sans-serif",
};

/* ============================== Settings defaults ============================== */

// [Setting, default value, help]. Setup / repair adds missing rows and never overwrites a value.
const DEFAULT_SETTINGS = [
  ['P&C name', 'Wembley PS P&C', 'Shown on pages and cards.'],
  ['School name', 'Wembley Primary School', 'Shown on cards.'],
  ['Family & teacher page address', '', 'The PUBLIC Web app URL (Deploy › Execute as: Me · Who has access: Anyone). Ends in /exec. Contribution and recipient links are built from it.'],
  ['Admin dashboard address', '', 'The ADMIN Web app URL (Deploy › Execute as: Me · Who has access: Anyone within wembleypc.org.au). Ends in /exec.'],
  ['Administrators', '', 'Email addresses allowed to use the admin dashboard, separated by commas. Must be @wembleypc.org.au accounts. Setup adds the account that ran it.'],
  ['Contact email', 'hello@wembleypc.org.au', 'Shown to families when a link has closed or can\'t be found.'],
  ['Logo file', 'https://drive.google.com/file/d/1oz7XvHtdJCFUA8JS6ZiTTbNs-yYGm-pc/view', 'Drive link to the full-colour P&C logo (PNG). Blank = the P&C name in text.'],
  ['New messages', 'Show automatically', '"Show automatically" = messages go straight onto the card (anything flagged is held for review). "Hold for review" = every message waits for an admin to approve it.'],
  ['Watch words', 'shit, fuck, bitch, bastard, crap, damn, dick, piss, slut, wanker, idiot, stupid, hate, kill', 'Messages containing any of these words (comma-separated) are held for review. Links, email addresses and phone numbers are always held.'],
  ['Max message length', '600', 'Characters. Up to 1500.'],
  ['Max name length', '40', 'Characters for "From". Up to 60.'],
  ['Max messages per card', '200', 'A safety limit. Families see a friendly message once a card is full.'],
  ['Submissions per card per 10 minutes', '60', 'Abuse protection. Normal classes never reach this.'],
  ['Show message count to families', 'Yes', 'Yes = the family page says how many messages have been added (never what they say).'],
  ['Low contribution threshold', '5', 'Cards with fewer messages than this are highlighted on the dashboard.'],
  ['Default deadline (days)', '14', 'New cards get a deadline this many days from today unless you choose one.'],
  ['Card footer', 'Wembley Primary School P&C Association', 'Small line at the end of every card.'],
  ['Recipient links work after archiving', 'Yes', 'Yes = teachers can still open their finalised card after it is archived, until its messages are deleted under the retention settings.'],
  ['Delete archived card messages after (months)', '24', 'Messages on cards archived longer than this are permanently deleted by the daily job, and the recipient link stops working. 0 = never.'],
  ['Delete removed messages after (days)', '30', 'Messages an admin removed are permanently deleted after this many days. 0 = never.'],
  ['Keep activity log for (months)', '24', 'Older log rows are deleted by the daily job. 0 = keep forever.'],
  ['App version', APP_VERSION, 'Set by Setup / repair. Don\'t edit.'],
];

/* ============================== Occasions ============================== */

// Seeded once into the Occasions tab, where committees can edit wording or add occasions without code.
// Placeholders: {Recipient} {Class} {Year} {PCName} {School}
const DEFAULT_OCCASIONS = [
  ['End of year teacher thank you', '',
    'Families of {Class} are making a thank-you card for {Recipient}. Add a few words: a favourite moment, something your child loved this year, or simply thank you.',
    'Dear {Recipient}, the families of {Class} wanted to say thank you for everything you have done this year. Here are a few words from all of us.',
    'Thank you for the care, patience and fun you have brought to our children\'s year. Have a wonderful, well-earned break!',
    'With love from the families of {Class}', 'pandc', 'Yes', 'The main end-of-year campaign: one card per class.'],
  ['Education assistant appreciation', 'Thank you for everything you do',
    'Families of {Class} are making a card for {Recipient}. Share a moment when they made a difference for your child.',
    'Dear {Recipient}, thank you for the support, kindness and encouragement you give every day. Here are a few words from our families.',
    'Our children are lucky to have you. Thank you!', 'With thanks from the families of {Class}', 'pandc', 'Yes', ''],
  ['World Teachers\' Day', 'Happy World Teachers\' Day',
    'It\'s World Teachers\' Day! Add a short message for {Recipient} from your family.',
    'Dear {Recipient}, happy World Teachers\' Day! Thank you for all you do for our children.',
    'We appreciate you today and every day.', 'From the families of {Class}', 'pandc', 'Yes', ''],
  ['Staff farewell', 'Farewell and thank you',
    '{Recipient} is moving on. Add a message to wish them well and say thank you.',
    'Dear {Recipient}, as you begin your next adventure, our community wanted to say thank you and wish you all the best.',
    'You will be greatly missed. Thank you, and good luck!', 'From the {School} community', 'classic', 'Yes', ''],
  ['Principal appreciation', 'Thank you for leading our school',
    'Add a message of thanks for {Recipient} from your family.',
    'Dear {Recipient}, thank you for your leadership, warmth and care for every child at {School}.',
    'With gratitude from our whole school community.', 'From the families of {School}', 'classic', 'Yes', ''],
  ['Volunteer appreciation', 'Thank you for volunteering',
    'Add a message for {Recipient} to thank them for giving their time to our school.',
    'Dear {Recipient}, our school runs on the generosity of people like you. Thank you!',
    'With thanks from the {PCName} and our school community.', 'From the {PCName}', 'pandc', 'Yes', ''],
  ['Committee farewell', 'Thank you for your service',
    'Add a message for {Recipient} as they step down from the P&C committee.',
    'Dear {Recipient}, thank you for the time, energy and ideas you have given the P&C and our school.',
    'We couldn\'t have done it without you.', 'From the {PCName} committee', 'pandc', 'Yes', ''],
  ['Sponsor appreciation', 'Thank you for supporting our school',
    'Add a message for {Recipient} to thank them for their support.',
    'Dear {Recipient}, thank you for your generous support of {School} and the {PCName}.',
    'Your support makes a real difference to our children.', 'From the {PCName}', 'classic', 'Yes', ''],
];
