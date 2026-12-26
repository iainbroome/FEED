/**
 * Latest job on the homepage, in a card below the first post.
 * It comes from the job board's Cloudflare Worker. If it can't load, the card
 * stays hidden.
 */
const JOBS_URL = 'https://clc-bookmarks.iain-831.workers.dev/jobs.json';

// Jobs with no closing date are hidden this many days after they were added.
const MAX_AGE_DAYS = 30;

const card = document.querySelector('[data-latest-job]');

function isLive(job) {
	if (job.closes) {
		// Today's date in the UK, as 2027-01-15.
		const today = new Intl.DateTimeFormat('en-CA', {
			timeZone: 'Europe/London',
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
		}).format(new Date());
		return job.closes >= today;
	}
	return Date.now() - Date.parse(job.created) < MAX_AGE_DAYS * 86400000;
}

function getSafeLink(url) {
	try {
		const { protocol, href } = new URL(url);
		return protocol === 'https:' || protocol === 'http:' ? href : '';
	} catch {
		return '';
	}
}

function formatPlaces(places = []) {
	return places.length > 2
		? `${places[0]} and ${places.length - 1} more places`
		: places.join(' or ');
}

// "2027-01-15" as "Closes 15 January 2027".
function formatClosing(closes) {
	if (!closes) return '';
	const date = new Intl.DateTimeFormat('en-GB', {
		timeZone: 'UTC',
		day: 'numeric',
		month: 'long',
		year: 'numeric',
	}).format(new Date(`${closes}T00:00:00Z`));
	return `Closes ${date}`;
}

function renderJob(template, job) {
	const item = template.content.cloneNode(true);
	const details = {
		title: job.title,
		org: job.org,
		places: formatPlaces(job.locations),
		types: (job.types || []).join(', '),
		salary: job.salary,
		closes: formatClosing(job.closes),
	};

	item.querySelectorAll('[data-job]').forEach((element) => {
		const text = details[element.dataset.job];
		element.textContent = text || '';
		element.hidden = !text;
	});
	item.querySelector('[data-job="title"]').href = getSafeLink(job.link);

	return item;
}

async function showLatestJob() {
	const response = await fetch(JOBS_URL);
	if (!response.ok) throw new Error(`Request failed: ${response.status}`);

	const data = await response.json();
	const jobs = data.jobs
		.filter((job) => job.title && getSafeLink(job.link) && isLive(job))
		.sort((a, b) => Date.parse(b.created) - Date.parse(a.created));
	if (!jobs.length) return;

	const total = data.total || jobs.length;

	card
		.querySelector('[data-latest-job-content]')
		.append(renderJob(card.querySelector('template'), jobs[0]));
	card.querySelector('[data-latest-job-total]').textContent =
		total > 1 ? total : '';
	card.hidden = false;
}

if (card) {
	showLatestJob().catch((error) => {
		// eslint-disable-next-line no-console -- helps to find out why the job is missing.
		console.error('Latest job:', error);
	});
}
