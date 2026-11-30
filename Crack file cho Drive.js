(async function () {

    // 1. Nạp thư viện jsPDF
    let scriptURL = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
    let trustedURL = scriptURL;
    if (window.trustedTypes && trustedTypes.createPolicy) {
        try {
            const policy = trustedTypes.createPolicy("pdfPolicyAuto", { createScriptURL: (url) => url });
            trustedURL = policy.createScriptURL(scriptURL);
        } catch (e) {}
    }

    await new Promise((resolve, reject) => {
        let s = document.createElement("script");
        s.src = trustedURL;
        s.onload = resolve;
        s.onerror = reject;
        document.body.appendChild(s);
    });
    console.log("✅ Thư viện jsPDF đã sẵn sàng!");

    // 2. Xác định khung cuộn của Google Drive
    let scroller = null;
    const allEls = document.querySelectorAll('*');
    for (let el of allEls) {
        const style = getComputedStyle(el);
        if ((style.overflowY === 'scroll' || style.overflowY === 'auto') && el.scrollHeight > el.clientHeight + 100) {
            if (!scroller || el.scrollHeight > scroller.scrollHeight) {
                scroller = el;
            }
        }
    }
    if (!scroller) scroller = document.documentElement;

    // Đưa về đầu trang
    scroller.scrollTop = 0;
    await new Promise(r => setTimeout(r, 600));

    // Bộ nhớ lưu trữ trang: key là tọa độ Y tuyệt đối trong tài liệu
    let capturedPages = new Map();

    const captureCurrentPages = () => {
        let imgs = document.querySelectorAll('img');
        for (let img of imgs) {
            if (!img.src || !img.src.startsWith('blob:https://drive.google.com/')) continue;
            if (img.naturalWidth === 0 || img.naturalHeight === 0) continue;

            let rect = img.getBoundingClientRect();
            let absoluteTop = Math.round(rect.top + scroller.scrollTop);

            // Kiểm tra xem trang ở vị trí này đã được chụp chưa (dung sai 60px)
            let exists = false;
            for (let y of capturedPages.keys()) {
                if (Math.abs(y - absoluteTop) < 60) {
                    exists = true;
                    break;
                }
            }

            if (!exists) {
                let canvas = document.createElement('canvas');
                canvas.width = img.naturalWidth;
                canvas.height = img.naturalHeight;
                let ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight);
                let imgData = canvas.toDataURL('image/jpeg', 0.90);

                capturedPages.set(absoluteTop, {
                    imgData: imgData,
                    width: img.naturalWidth,
                    height: img.naturalHeight,
                    y: absoluteTop
                });
                console.log(`📸 Đã bắt được trang thứ ${capturedPages.size}...`);
            }
        }
    };

    // 3. Tự động cuộn từng nấc xuống cuối tài liệu
    let currentScroll = 0;
    let step = Math.floor(window.innerHeight * 0.7); // Cuộn mỗi lần 70% màn hình để không bị lướt qua trang

    while (currentScroll < scroller.scrollHeight) {
        captureCurrentPages();
        currentScroll += step;
        scroller.scrollTop = currentScroll;
        
        // Chờ 500ms để Google Drive kịp nạp hình ảnh của trang mới
        await new Promise(r => setTimeout(r, 500));
        captureCurrentPages();

        if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 20) {
            break;
        }
    }

    // Chờ 800ms và quét lần cuối ở trang cuối cùng
    await new Promise(r => setTimeout(r, 800));
    captureCurrentPages();

    console.log(`🎉 Quét hoàn tất! Thu thập được ${capturedPages.size} trang. Đang ghép thành file PDF...`);

    if (capturedPages.size === 0) {
        console.error("❌ Không tìm thấy ảnh trang nào. Vui lòng kiểm tra lại chế độ xem.");
        return;
    }

    // 4. Sắp xếp lại các trang theo đúng thứ tự từ trên xuống dưới
    let sortedPages = Array.from(capturedPages.values()).sort((a, b) => a.y - b.y);

    const { jsPDF } = window.jspdf;
    let pdf = null;

    for (let i = 0; i < sortedPages.length; i++) {
        let page = sortedPages[i];
        let orientation = page.width > page.height ? 'l' : 'p';

        if (i === 0) {
            pdf = new jsPDF({
                orientation: orientation,
                unit: 'px',
                format: [page.width, page.height]
            });
        } else {
            pdf.addPage([page.width, page.height], orientation);
        }

        pdf.addImage(page.imgData, 'JPEG', 0, 0, page.width, page.height, '', 'FAST');
        let progress = Math.floor(((i + 1) / sortedPages.length) * 100);
        console.log(`Đang ghép file: ${progress}% (Trang ${i + 1}/${sortedPages.length})`);
    }

    let title = document.querySelector('meta[itemprop="name"]')?.content || document.title || 'Tai_lieu_hoan_chinh.pdf';
    if (!title.toLowerCase().endsWith(".pdf")) {
        title += ".pdf";
    }

    console.log(`💾 Đang tải xuống file: ${title}...`);
    pdf.save(title);
    console.log(`✨ HOÀN TẤT! Đã tải về thành công toàn bộ ${sortedPages.length} trang.`);
})();
