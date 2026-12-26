/**
 * Latest jobs on the homepage: a list in the sidebar, and one job in a card
 * below the first post on screens too narrow for the sidebar.
 * The jobs come from the job board's Cloudflare Worker. If they can't load,
 * both places stay hidden.
 */
const JOBS_URL = 'https://clc-bookmarks.iain-831.workers.dev/jobs.json';

// Jobs with no closing date are hidden this many days after they were added.
const MAX_AGE_DAYS = 30;

const containers = document.querySelectorAll('[data-latest-jobs]');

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
	const places = formatPlaces(job.locations);
	const details = {
		title: job.title,
		org: job.org,
		places,
		employer: [job.org, places].filter(Boolean).join(', '),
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

async function showLatestJobs() {
	const response = await fetch(JOBS_URL);
	if (!response.ok) throw new Error(`Request failed: ${response.status}`);

	const data = await response.json();
	const jobs = data.jobs
		.filter((job) => job.title && getSafeLink(job.link) && isLive(job))
		.sort((a, b) => Date.parse(b.created) - Date.parse(a.created));
	if (!jobs.length) return;

	const total = data.total || jobs.length;

	containers.forEach((container) => {
		const template = container.querySelector('template');
		const list = container.querySelector('[data-latest-jobs-list]');

		jobs
			.slice(0, Number(container.dataset.latestJobs))
			.forEach((job) => list.append(renderJob(template, job)));

		container.querySelector('[data-latest-jobs-total]').textContent =
			total > 1 ? total : '';
		container.hidden = false;
	});
}

if (containers.length) {
	showLatestJobs().catch((error) => {
		// eslint-disable-next-line no-console -- helps to find out why the jobs are missing.
		console.error('Latest jobs:', error);
	});
}
