// 等待 TavernHelper 初始化
async function initGreetingSwiper() {
    // 确保 TavernHelper 可用
    if (!window.TavernHelper) {
        console.log('TavernHelper not found, waiting...');
        setTimeout(initGreetingSwiper, 1000);
        return;
    }

    const TH = window.TavernHelper;
    const { tavern_events } = window.SillyTavern.eventTypes ? window.SillyTavern : { tavern_events: window.tavern_events };

    /**
     * 切换开场白的函数
     * @param {number} value  偏移量 或 绝对索引
     * @param {boolean} isAbsolute 是否为绝对跳转（true=跳转到指定页, false=相对上一页/下一页）
     */
    async function switchGreeting(value, isAbsolute = false) {
        try {
            const msgs = TH.getChatMessages(0, { include_swipes: true });
            
            if (!msgs || msgs.length === 0) return;
            const msgData = msgs[0];

            if (!msgData.swipes || msgData.swipes.length <= 1) {
                toastr.info("当前角色只有一个开场白");
                return;
            }

            const total = msgData.swipes.length;
            const current = msgData.swipe_id || 0;
            let nextIndex = current;

            if (isAbsolute) {
                // 绝对跳转模式 (直接跳到某页)
                nextIndex = value;
            } else {
                if (value === 0) {
                    // 随机模式
                    do {
                        nextIndex = Math.floor(Math.random() * total);
                    } while (nextIndex === current && total > 1);
                } else {
                    // 相对模式 (上一页/下一页)
                    nextIndex = (current + value + total) % total;
                }
            }

            // 边界检查，防止越界
            if (nextIndex < 0) nextIndex = 0;
            if (nextIndex >= total) nextIndex = total - 1;

            // 如果没变化就不刷新
            if (nextIndex === current) return;

            // 更新消息
            await TH.setChatMessages([{
                message_id: 0,
                swipe_id: nextIndex
            }], { refresh: 'affected' });

        } catch (error) {
            console.error("切换开场白失败:", error);
            toastr.error("切换失败，请查看控制台");
        }
    }

    /**
     * 处理点击页码文本，弹出输入框跳转
     */
    function handlePageJump(total) {
        // 使用酒馆自带的弹窗或者是原生 prompt
        const input = prompt(`请输入要跳转的页码 (1 - ${total}):`);
        if (input === null) return; // 取消

        const page = parseInt(input);
        if (isNaN(page) || page < 1 || page > total) {
            toastr.warning("请输入有效的页码");
            return;
        }

        // 转换为 0-based 索引并跳转
        switchGreeting(page - 1, true);
    }

    /**
     * 渲染控制面板
     */
    function renderControls() {
        const $msgDiv = TH.retrieveDisplayedMessage(0);
        if ($msgDiv.length === 0) return;
        
        $msgDiv.find('.th-greeting-controls').remove();

        const msgs = TH.getChatMessages(0, { include_swipes: true });
        if (!msgs || msgs.length === 0) return;
        const msgData = msgs[0];

        if (!msgData.swipes || msgData.swipes.length <= 1) return;

        const currentIdx = (msgData.swipe_id || 0) + 1;
        const totalCount = msgData.swipes.length;

        const $controls = $(`
            <div class="th-greeting-controls" style="
                margin-top: 10px; 
                padding: 5px; 
                border-top: 1px solid rgba(128,128,128,0.3); 
                display: flex; 
                justify-content: center; 
                align-items: center; 
                gap: 8px;
                opacity: 0.9;
                user-select: none;
            ">
            </div>
        `);

        const btnStyle = `class="menu_button" style="padding: 2px 8px; min-width: 28px; font-weight:bold;"`;

        // 定义按钮
        const $firstBtn = $(`<button ${btnStyle} title="第一条 (Jump to First)"> &lt;&lt; </button>`); // <<
        const $prevBtn = $(`<button ${btnStyle} title="上一条"> ← </button>`);
        const $randBtn = $(`<button ${btnStyle} title="随机切换"> 🎲 </button>`);
        const $nextBtn = $(`<button ${btnStyle} title="下一条"> → </button>`);
        const $lastBtn = $(`<button ${btnStyle} title="最后一条 (Jump to Last)"> &gt;&gt; </button>`); // >>
        
        // 页码显示 (添加了指针样式和点击提示)
        const $info = $(`<span style="font-family: monospace; cursor: pointer; padding: 0 5px; border-bottom: 1px dotted;" title="点击跳转到特定页码"> ${currentIdx} / ${totalCount} </span>`);

        // 绑定事件
        // switchGreeting(偏移量, isAbsolute)
        $firstBtn.on('click', (e) => { e.stopPropagation(); switchGreeting(0, true); }); // 跳到索引 0
        $prevBtn.on('click', (e) => { e.stopPropagation(); switchGreeting(-1, false); });
        $randBtn.on('click', (e) => { e.stopPropagation(); switchGreeting(0, false); });
        $nextBtn.on('click', (e) => { e.stopPropagation(); switchGreeting(1, false); });
        $lastBtn.on('click', (e) => { e.stopPropagation(); switchGreeting(totalCount - 1, true); }); // 跳到最后
        
        // 点击文字跳转
        $info.on('click', (e) => { e.stopPropagation(); handlePageJump(totalCount); });

        // 组装
        $controls.append($firstBtn, $prevBtn, $randBtn, $info, $nextBtn, $lastBtn);
        
        $msgDiv.find('.mes_text').append($controls);
    }

    const renderHandler = (msgId) => {
        if (msgId === 0) {
            setTimeout(renderControls, 10);
        }
    };

    TH.eventOn(tavern_events.CHARACTER_MESSAGE_RENDERED, renderHandler);
    
    TH.eventOn(tavern_events.CHAT_CHANGED, () => {
        setTimeout(() => renderHandler(0), 200);
    });

    renderHandler(0);
    console.log('Advanced Greeting Swiper Loaded.');
}

$(document).ready(initGreetingSwiper);
