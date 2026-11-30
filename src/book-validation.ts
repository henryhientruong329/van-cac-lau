export function validateBook(book:{title:string;summary:string;chapters:{title:string;text:string}[]}){
 if(!book.title.trim())return {message:'Chưa nhập tên tác phẩm.',chapter:null};
 if(!book.summary.trim())return {message:'Chưa nhập phần Tóm tắt của tác phẩm.',chapter:null};
 if(!book.chapters.length)return {message:'Tác phẩm cần ít nhất một chương có nội dung.',chapter:null};
 for(let i=0;i<book.chapters.length;i++){const c=book.chapters[i];if(!c.title.trim())return {message:`Chương ${i+1} chưa có tên. Vui lòng đặt tên hoặc bỏ chương chưa dùng.`,chapter:i};if(!c.text.trim())return {message:`Chương ${i+1} “${c.title}” chưa có nội dung. Vui lòng viết nội dung hoặc bỏ chương chưa dùng.`,chapter:i}}
 return null;
}
export function removeChapterAt<T>(chapters:T[],index:number){return chapters.length>1&&index>=0&&index<chapters.length?chapters.filter((_,i)=>i!==index):chapters}
