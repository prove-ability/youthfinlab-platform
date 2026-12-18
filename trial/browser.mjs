import {chromium,expect} from '@playwright/test';
const browser=await chromium.launch({channel:'chrome'});
try{
  const context=await browser.newContext({baseURL:'http://127.0.0.1:8787',viewport:{width:390,height:740}});
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.name));
  await page.goto('/invest');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('button',{name:'로그인하기'})).toBeVisible();
  const password=page.locator('#password');
  await password.fill('test-only');
  await page.getByLabel('비밀번호 보기').click();
  await expect(password).toHaveAttribute('type','text');
  await page.getByLabel('비밀번호 숨기기').click();
  await expect(password).toHaveAttribute('type','password');
  await page.getByRole('button',{name:'로그인하기'}).click();
  await expect(page.locator('#classCode')).toBeFocused();
  await context.addCookies([{name:'guests_session',value:'invalid-json',url:page.url()}]);
  await page.goto('/ranking');
  await expect(page).toHaveURL(/\/login$/);
  expect((await context.cookies()).some(c=>c.name==='guests_session')).toBe(false);
  expect(errors).toEqual([]);
}finally{await browser.close()}
