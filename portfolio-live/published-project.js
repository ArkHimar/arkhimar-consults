import {practiceCategories} from './catalog.mjs';

const uuidPattern = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

function webUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value, location.origin);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : null;
  } catch {
    return null;
  }
}

export async function renderPublishedProject(root, client) {
  const query = selector => root.querySelector(selector);
  const message = query('[data-case-message]');
  const id = new URLSearchParams(location.search).get('id') || '';
  if (!uuidPattern.test(id)) {
    message.textContent = 'Project not found.';
    return;
  }
  if (!client) {
    message.textContent = 'This project is temporarily unavailable.';
    return;
  }

  const {data: project, error} = await client.from('portfolio_projects')
    .select('title,summary,image_url,external_url,status,tags,practice,video_path')
    .eq('published', true).eq('id', id).maybeSingle();
  if (!project || !Object.hasOwn(practiceCategories, project.practice)) {
    message.textContent = error ? 'This project is temporarily unavailable.' : 'Project not found.';
    return;
  }

  const discipline = practiceCategories[project.practice];
  document.title = `${project.title} — ArkHimar Portfolio`;
  const back = query('[data-case-back]');
  back.href = `/portfolio/${project.practice}`;
  back.textContent = `← ${discipline}`;
  query('[data-case-title]').textContent = project.title;
  query('[data-case-category]').textContent = discipline;
  query('[data-case-practice]').textContent = discipline;
  query('[data-case-summary]').hidden = true;
  const notes = query('[data-case-notes]');
  for (const paragraph of project.summary.split(/\n\s*\n/)) {
    const detail = document.createElement('p');
    detail.textContent = paragraph;
    notes.append(detail);
  }

  const imageUrl = webUrl(project.image_url);
  const media = query('[data-case-media]');
  media.hidden = !imageUrl;
  if (imageUrl) {
    const image = document.createElement('img');
    image.src = imageUrl.href;
    image.alt = project.title;
    media.append(image);
  }

  query('[data-case-status]').textContent = project.status;
  query('[data-case-status-row]').hidden = !project.status;
  const tags = (project.tags || []).filter(Boolean);
  query('[data-case-tags]').textContent = tags.join(' · ');
  query('[data-case-tags-row]').hidden = !tags.length;

  const destination = webUrl(project.external_url);
  if (destination) {
    const launch = document.createElement('a');
    launch.className = 'secondary-button';
    launch.href = destination.href;
    launch.target = '_blank';
    launch.rel = 'noopener noreferrer';
    launch.textContent = 'Open project';
    query('[data-case-links]').append(launch);
  }

  query('[data-case-content]').hidden = false;
  message.hidden = true;

  if (project.video_path) {
    const {data} = await client.storage.from('portfolio-videos')
      .createSignedUrl(project.video_path, 900);
    const videoUrl = webUrl(data?.signedUrl);
    if (videoUrl) {
      const video = document.createElement('video');
      video.controls = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.setAttribute('aria-label', `${project.title} video`);
      if (imageUrl) video.poster = imageUrl.href;
      video.src = videoUrl.href;
      media.replaceChildren(video);
      media.hidden = false;
    }
  }
}
