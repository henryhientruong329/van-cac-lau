import test from 'node:test';
import assert from 'node:assert/strict';
import {messageFor,photoFor,storyLink} from '../narration/publication.js';
test('chapter post opens its one-based chapter and uses its illustration',()=>{
 const job={kind:'chapter',book_id:'book',chapter_count:4,chapter_image:'https://images.example/chapter',book_cover:'https://images.example/cover'};
 assert.equal(new URL(storyLink(job)).searchParams.get('chapter'),'4');
 assert.ok(messageFor(job).includes(storyLink(job)));
 assert.equal(photoFor(job),job.chapter_image);
 assert.equal(photoFor({...job,chapter_image:''}),job.book_cover);
 assert.equal(new URL(storyLink({...job,kind:'new'})).searchParams.has('chapter'),false);
});
