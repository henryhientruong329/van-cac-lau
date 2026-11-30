export async function authorizeChapterPdf(client:any,access:()=>Promise<{locked:boolean}>,book:any,chapter:number){
 const {data:{user},error:authError}=await client.auth.getUser();if(authError||!user)throw Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
 if((await access()).locked)throw Error('Tài khoản đang bị khóa, không thể tải PDF.');
 const {data,error}=await client.from('vcl_books').select('id,data,published,archived').eq('id',book.id).single();
 if(error||!data?.published||data.archived)throw Error('Chỉ tải được chương của tác phẩm đang công khai.');
 const selected=data.data.chapters?.[chapter];if(!selected||selected.title!==book.chapters[chapter]?.title||selected.text!==book.chapters[chapter]?.text)throw Error('Chương vừa được cập nhật. Hãy mở lại tác phẩm trước khi tải.');
 return data.data;
}
