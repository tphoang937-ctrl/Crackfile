(async function() {
    console.log("🚀 Bắt đầu quét và làm sạch tài liệu...");

    const scroller = document.querySelector('.document_scroller') || document.documentElement;
    const getPages = () => document.querySelectorAll('.outer_page, .page, [id^="outer_page_"]');

    // 1. TỰ ĐỘNG CUỘN ĐỂ NẠP HẾT TẤT CẢ CÁC TRANG
    let totalPages = null;
    const counterMatch = document.body.innerText.match(/(\d+)\s*[\/|of]\s*(\d+)/i);
    if (counterMatch && counterMatch) {
        totalPages = parseInt(counterMatch, 10);
    }

    let noChangeCount = 0;
    let step = 0;
    while (true) {
        step++;
        scroller.scrollTop += 2000;
        window.scrollBy(0, 2000);
        await new Promise(r => setTimeout(r, 250));

        const currentPages = getPages().length;
        const currentScroll = scroller.scrollTop || window.scrollY;
        const maxScroll = (scroller.scrollHeight || document.documentElement.scrollHeight) - (scroller.clientHeight || window.innerHeight);

        if (totalPages) {
            console.log(`⏳ Đang nạp: ${currentPages}/${totalPages} trang...`);
            if (currentPages >= totalPages && Math.abs(currentScroll - maxScroll) < 150) break;
        } else {
            console.log(`⏳ Đang nạp: ${currentPages} trang...`);
        }

        if (Math.abs(currentScroll - maxScroll) < 150) {
            noChangeCount++;
            if (noChangeCount >= 4) break;
        } else {
            noChangeCount = 0;
        }
        if (step > 500) break;
    }

    scroller.scrollTop = 0;
    window.scrollTo(0, 0);
    await new Promise(r => setTimeout(r, 500));

    // 2. XOÁ SẠCH MỌI PHẦN TỬ THỪA CỦA SCRIBD TRÊN DOM
    // Xóa logo [SCRIBD], thanh header trên cùng, thanh công cụ dưới đáy
    const junkSelectors = [
        '.toolbar', '.bottom_bar', '[class*="bottom_bar"]', 
        '.between_page_portal_root', '.mobile_navigation', 
        'header', 'footer', 'nav', '[class*="header"]', 
        '[class*="branding"]', '[class*="logo"]', '.banner'
    ];
    
    junkSelectors.forEach(sel => {
        document.querySelectorAll(sel).forEach(el => {
            // Chỉ xóa nếu phần tử đó KHÔNG chứa trang sách bên trong
            if (!el.querySelector('.outer_page, .page')) {
                el.remove();
            }
        });
    });

    // 3. ĐO KÍCH THƯỚC TRANG GỐC
    const pages = getPages();
    if (!pages.length) return console.error("❌ Không tìm thấy trang nào!");

    const rect = pages[0].getBoundingClientRect();
    const pageWidth = Math.round(rect.width);
    const pageHeight = Math.round(rect.height);

    // 4. CHÈN CSS ÉP KHUNG IN NGUYÊN BẢN (KHÔNG CHỪA LỀ, KHÔNG WATERMARK)
    const oldStyle = document.getElementById('scribd-clean-print');
    if (oldStyle) oldStyle.remove();

    const style = document.createElement('style');
    style.id = 'scribd-clean-print';
    style.innerHTML = `
        @page {
            size: ${pageWidth}px ${pageHeight}px !important;
            margin: 0 !important; /* Xóa sạch lề trắng mặc định */
        }
        @media print {
            /* Ẩn mọi thứ không phải là khung chứa trang */
            body * {
                visibility: hidden !important;
            }
            #outer_page_container, #outer_page_container *,
            .document_scroller, .document_scroller *,
            .page_column, .page_column * {
                visibility: visible !important;
            }

            html, body {
                margin: 0 !important;
                padding: 0 !important;
                overflow: visible !important;
                height: auto !important;
                background: #ffffff !important;
            }

            .document_scroller, #outer_page_container, .page_column {
                position: static !important;
                margin: 0 !important;
                padding: 0 !important;
                overflow: visible !important;
                height: auto !important;
                width: 100% !important;
            }

            /* Định dạng từng trang PDF hoàn hảo */
            .outer_page, .page, [id^="outer_page_"] {
                display: block !important;
                position: relative !important;
                top: 0 !important;
                left: 0 !important;
                width: ${pageWidth}px !important;
                height: ${pageHeight}px !important;
                margin: 0 auto !important;
                padding: 0 !important;
                box-shadow: none !important;
                border: none !important;
                page-break-after: always !important;
                break-after: page !important;
                page-break-inside: avoid !important;
                break-inside: avoid !important;
            }
        }
    `;
    document.head.appendChild(style);

    console.log("🎉 Đã làm sạch hoàn toàn! Hộp thoại In đang mở...");
    setTimeout(() => {
        window.print();
    }, 800);
})();
