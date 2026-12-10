import { test, expect } from '@playwright/test';
import JSZip from 'jszip';
import { readFile } from 'node:fs/promises';

const base = 'http://127.0.0.1:4173';
async function instagramZip(followers, following) {
  const zip = new JSZip();
  const html = names => '<html>' + names.map(n => '<a href="https://www.instagram.com/' + n + '/">' + n + '</a>').join('') + '</html>';
  zip.file('connections/followers_and_following/followers_1.html', html(followers));
  zip.file('connections/followers_and_following/following.html', html(following));
  zip.file('connections/followers_and_following/blocked_profiles.html', html(['ignored']));
  return { name: 'instagram.zip', mimeType: 'application/zip', buffer: await zip.generateAsync({type:'nodebuffer'}) };
}
async function xZip(followers, following) {
  const zip = new JSZip();
  zip.file('data/follower.js', 'window.YTD.follower.part0 = ' + JSON.stringify(followers.map(screenName => ({ follower: {screenName} }))));
  zip.file('data/following.js', 'window.YTD.following.part0 = ' + JSON.stringify(following.map(screenName => ({ following: {screenName} }))));
  return { name: 'x-archive.zip', mimeType: 'application/zip', buffer: await zip.generateAsync({type:'nodebuffer'}) };
}
function resultList(section, name) {
  return section.locator('.result-card').filter({has:section.page().getByRole('heading',{name,exact:true})}).locator('li');
}

test('production website: imports, relationships, snapshots, shared connections, persistence and privacy', async ({page}) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base);
  await expect(page.getByRole('heading',{name:'See who disappeared from your follower world.'})).toBeVisible();
  const instagram = page.locator('#upload-tool');
  const igResults = page.locator('.relationship-section').filter({has:page.getByRole('heading',{name:'Instagram relationship insights',exact:true})});
  const xResults = page.locator('.relationship-section').filter({has:page.getByRole('heading',{name:'Twitter/X relationship insights',exact:true})});
  const panel = page.locator('#advanced-analysis');

  // Verify that old import and relationship behavior survives the reusable engine.
  await instagram.locator('input[type=file]').setInputFiles(await instagramZip(['Alex','ALEX','Sarah','John'],['alex','Emma','SARAH']));
  await expect(igResults).toBeVisible();
  await expect(resultList(igResults,'Mutuals')).toHaveText(['@alex','@sarah']);
  await expect(resultList(igResults,'Not following you back')).toHaveText(['@emma']);
  await expect(resultList(igResults,'You do not follow back')).toHaveText(['@john']);
  await instagram.locator('#snapshotName').fill('Earlier synthetic observation');
  await instagram.getByRole('button',{name:'Save snapshot',exact:true}).click();
  await expect(page.locator('.snapshot-list')).toContainText('Earlier synthetic observation');

  const download = page.waitForEvent('download');
  await igResults.getByRole('button',{name:'Export insights CSV'}).click();
  const csv = await readFile(await (await download).path(),'utf8');
  expect(csv).toContain('"mutual","alex"');
  expect(csv).toContain('"not_following_you_back","emma"');
  expect(csv).not.toContain('ignored');

  await instagram.locator('input[type=file]').setInputFiles(await instagramZip(['alex','Sarah','Michael'],['alex','Emma']));
  await expect(igResults).toBeVisible();
  await expect(resultList(igResults,'Mutuals')).toHaveText(['@alex']);
  await instagram.getByRole('button',{name:'Compare upload to latest saved'}).click();
  await expect(resultList(page.locator('.results-column'),'Unfollowed you')).toHaveText(['@john']);
  await expect(resultList(page.locator('.results-column'),'New followers')).toHaveText(['@michael']);
  await instagram.locator('#snapshotName').fill('Later synthetic observation');
  await instagram.getByRole('button',{name:'Save snapshot',exact:true}).click();
  await instagram.getByRole('button',{name:'Compare latest two saved'}).click();
  await expect(resultList(page.locator('.results-column'),'Unfollowed you')).toHaveText(['@john']);
  await expect(resultList(page.locator('.results-column'),'New followers')).toHaveText(['@michael']);
  const changeDownload = page.waitForEvent('download');
  await page.getByRole('button',{name:'Export results as CSV'}).click();
  const changes = await readFile(await (await changeDownload).path(),'utf8');
  expect(changes).toContain('"unfollowed","john"');
  expect(changes).toContain('"new_follower","michael"');

  // Verify X archive path also retains its existing relationship categories.
  await page.locator('#twitter-mode input[type=file]').setInputFiles(await xZip(['ALEX','alex','john'],['Alex','Emma']));
  await expect(xResults).toBeVisible();
  await expect(resultList(xResults,'Mutuals')).toHaveText(['@alex']);
  await expect(resultList(xResults,'Not following you back')).toHaveText(['@emma']);
  await expect(resultList(xResults,'You do not follow back')).toHaveText(['@john']);
  const xDownload = page.waitForEvent('download');
  await xResults.getByRole('button',{name:'Export X insights CSV'}).click();
  expect(await readFile(await (await xDownload).path(),'utf8')).toContain('"mutual","alex"');

  await page.getByRole('link',{name:'Advanced insights',exact:true}).click();
  await expect(panel).toBeVisible();
  await panel.getByRole('button',{name:'Load synthetic example'}).click();
  await panel.getByLabel('I have permission to analyze these lists', {exact:false}).check();
  await panel.getByRole('button',{name:'Analyze shared connections'}).click();
  await expect(panel.locator('tr').filter({hasText:'@alex'})).toContainText('3/3');
  await expect(panel.locator('tr').filter({hasText:'@sarah'})).toContainText('2/3');
  await expect(panel.locator('tr').filter({hasText:'@john'})).toContainText('2/3');
  await expect(panel.getByText('50.0%',{exact:true}).first()).toBeVisible();
  await panel.getByLabel('Search usernames',{exact:true}).fill('SARAH');
  await expect(panel.locator('tr').filter({hasText:'@alex'})).toHaveCount(0);
  await expect(panel.locator('tr').filter({hasText:'@sarah'})).toBeVisible();
  await panel.getByRole('textbox',{name:'List 1',exact:true}).fill('https://example.com');
  await panel.getByLabel('I have permission to analyze these lists',{exact:false}).check();
  await panel.getByRole('button',{name:'Analyze shared connections'}).click();
  await expect(panel.getByRole('alert')).toContainText('invalid username');

  await panel.getByRole('button',{name:'Follower persistence',exact:true}).click();
  await panel.getByLabel('Earlier synthetic observation',{exact:false}).check();
  await panel.getByLabel('Later synthetic observation',{exact:false}).check();
  await panel.getByLabel('These are distinct, complete follower observations',{exact:false}).check();
  await expect(panel.locator('tr').filter({hasText:'@alex'})).toContainText('2/2');
  await expect(panel.locator('tr').filter({hasText:'@john'})).toContainText('1/2');
  await expect(panel.locator('tr').filter({hasText:'@michael'})).toContainText('1/2');
  await page.setViewportSize({width:375,height:812});
  await expect(panel).toBeVisible();
  expect(await panel.evaluate(el=>el.getBoundingClientRect().right)).toBeLessThanOrEqual(376);

  await page.locator('.snapshot-item').filter({hasText:'Earlier synthetic observation'}).getByRole('button',{name:'Delete'}).click();
  await expect(page.locator('.snapshot-item')).toHaveCount(1);
  page.once('dialog', dialog=>dialog.accept());
  await page.getByRole('button',{name:'Clear all',exact:true}).click();
  await expect(page.locator('.snapshot-item')).toHaveCount(0);
  await expect(page.locator('#facebook-mode')).toContainText('Planned');
  await page.getByRole('button',{name:'Privacy Policy',exact:true}).click();
  await expect(page.getByRole('heading',{name:'FollowDrop Privacy Policy',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Back to FollowDrop',exact:false}).click();
  await expect(page.getByRole('heading',{name:'See who disappeared from your follower world.'})).toBeVisible();
  expect(errors).toEqual([]);
});
