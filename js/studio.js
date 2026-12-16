(() => {
  'use strict'
  const $ = q => document.querySelector(q)
  const root = document.documentElement
  const header = $('#topbar')
  const menu = $('.menu-toggle')
  const links = [...document.querySelectorAll('#chapters a, .cite-link')]
  const chapters = links.map(a => $(a.hash))
  const progress = $('.reading-progress')
  const home = $('#home')
  const quiet = matchMedia('(prefers-reduced-motion: reduce)')
  const mobile = matchMedia('(max-width: 925px)')
  let scheduled = false
  let current = -2

  // Keep wheel and touch motion native. Separate the orbit, model and points only while visible.
  const field = home.querySelector('.cloud')
  const introText = home.querySelector('.byline')
  const model = home.querySelector('.hero-scene')
  const rings = home.querySelector('.orbits')
  const down = home.querySelector('.scroll-down')
  const horizon = $('.glass-horizon')
  let previousTravel = -1
  function moveCover(rect) {
    const amount = quiet.matches ? 0 : Math.min(1, Math.max(0,-rect.top/Math.max(1,rect.height)))
    if (amount === previousTravel) return
    previousTravel = amount
    // Let the seam soften as it rises into the viewport.
    const edge = Math.min(1, amount * 4)
    horizon.style.setProperty('--rise', (edge * 7).toFixed(2)+'px')
    horizon.style.setProperty('--unfold', (1+edge*.34).toFixed(3))
    horizon.style.setProperty('--slide', (amount*9).toFixed(2)+'%')
    const offset = Math.min(rect.height, 800) * amount
    field.style.transform = amount ? 'translate3d(0,' + offset*.089 + 'px,0)' : ''
    rings.style.transform = amount ? 'translate3d(0,' + offset*.13 + 'px,0) rotate(' + amount*9 + 'deg)' : ''
    model.style.transform = amount ? 'translate3d(0,' + offset*.077 + 'px,0) scale(' + (1-.035*amount) + ')' : ''
    introText.style.transform = amount ? 'translate3d(0,' + -offset*.038 + 'px,0)' : ''
    down.style.opacity = String(Math.max(0, 1-amount*4.2))
    down.style.pointerEvents = amount > .25 ? 'none' : ''
  }

  new IntersectionObserver(([entry]) => {
    horizon.classList.toggle('resting', !entry.isIntersecting)
  },{rootMargin:'90px'}).observe(horizon)

  // A single line travels between chapter names. Derive coordinates from the actual text widths.
  const chaptersBar = $('#chapters')
  function showChapter(index) {
    const active = links[index]
    const visible = !mobile.matches && active && active.parentElement === chaptersBar
    chaptersBar.classList.toggle('has-section', Boolean(visible))
    if (!visible) return
    chaptersBar.style.setProperty('--guide-x', active.offsetLeft+'px')
    chaptersBar.style.setProperty('--guide-scale', String(active.offsetWidth/100))
  }
  new ResizeObserver(() => showChapter(current)).observe(chaptersBar)
  mobile.addEventListener('change', () => showChapter(current))

  // Respect section-specific margins and native history. Any new gesture cancels the glide.
  let glide = 0
  function interrupt() {
    if (glide) cancelAnimationFrame(glide)
    glide = 0
  }
  for (const event of ['wheel','pointerdown','touchstart','popstate','pagehide']) {
    addEventListener(event, interrupt, {passive:true})
  }
  addEventListener('keydown', event => {
    if (['Escape','Tab',' ','Home','End','PageUp','PageDown','ArrowDown','ArrowUp'].includes(event.key)) interrupt()
  })
  quiet.addEventListener('change', () => { interrupt(); schedule() })
  const px = value => Number.parseFloat(value) || 0
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    const a = event.target.closest('a[href^="#"]')
    if (!a || !a.hash || a.target || a.hasAttribute('download') || quiet.matches) return
    const target = document.getElementById(a.hash.slice(1))
    if (!target) return
    event.preventDefault()
    interrupt()
    const start = window.scrollY
    const top = start + target.getBoundingClientRect().top - px(getComputedStyle(root).scrollPaddingTop) - px(getComputedStyle(target).scrollMarginTop)
    const destination = Math.max(0, Math.min(top, root.scrollHeight - innerHeight))
    const distance = destination - start
    const duration = Math.min(1240, 300 + 12.5*Math.sqrt(Math.abs(distance)))
    if (location.hash !== a.hash) history.pushState(null, '', a.hash)
    const begin = performance.now()
    function nextFrame(time) {
      const u = Math.abs(distance)<2 ? 1 : Math.min(1, Math.max(0, (time-begin)/duration))
      const position = u*u*u*(10+u*(6*u-15))
      window.scrollTo({top:start + distance*position,behavior:'instant'})
      if (u<1) {
        glide = requestAnimationFrame(nextFrame)
        return
      }
      glide = 0
      if (!target.hasAttribute('tabindex')) {
        target.setAttribute('tabindex','-1')
        target.addEventListener('blur',()=>target.removeAttribute('tabindex'),{once:true})
      }
      target.focus({preventScroll:true})
    }
    glide=requestAnimationFrame(nextFrame)
  })

  // Animate only the gain. Reset off screen so small scrolls never reverse a visible bar.
  const coverage = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio >= .8) entry.target.classList.remove('at-baseline')
      else if (!entry.isIntersecting) entry.target.classList.add('at-baseline')
    }
  }, {threshold:[0,.8]})
  for (const row of document.querySelectorAll('#abstract .coverage .interval')) {
    row.classList.add('at-baseline')
    coverage.observe(row)
  }

  // First entry only. Without script, all content is already in its final, readable position.
  if (typeof Element.prototype.animate === 'function') {
    const onScreen = new Set()
    const arrived = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const el=entry.target
        arrived.unobserve(el)
        if (quiet.matches || entry.boundingClientRect.top<innerHeight*.22) continue
        const partner=el.classList.contains('film-slot') && el.previousElementSibling?.classList.contains('film-slot')
        const delay = !mobile.matches && partner && [...el.parentNode.children].indexOf(el)%2 ? 60 : 0
        const distance = mobile.matches ? 15 : 23
        const motion = el.animate([
          {opacity:.32,transform:'translate3d(0,'+distance+'px,0)'},
          {opacity:1,transform:'translate3d(0,0,0)'}
        ], {duration:540,delay,easing:'cubic-bezier(.19,.76,.27,1)',fill:'backwards'})
        onScreen.add(motion)
        motion.onfinish = motion.oncancel = () => onScreen.delete(motion)
      }
    },{rootMargin:'0px 0px -12px 0px'})
    for (const item of document.querySelectorAll([
      '#comparison .section-head','#comparison .film-slot','#abstract .abstract-copy','.coverage',
      '#overview .pipeline-heading','#overview figure','.method-overview','.scene-disclosure',
      '.results-top','#result-benchmark .table-scroll','.paper-curves','#results .detail-surface',
      '#citation header','#citation pre'
    ].join(','))) {
      if (item.getBoundingClientRect().top >= innerHeight-8) arrived.observe(item)
    }
    quiet.addEventListener('change',()=>{if (quiet.matches) for(const motion of onScreen) motion.cancel()})
  }

  function highlight() {
    scheduled = false
    const limit = root.scrollHeight - innerHeight
    const edge = header.offsetHeight
    const introRect = home.getBoundingClientRect()
    const inPaper = introRect.bottom <= edge
    moveCover(introRect)
    const cutoff = edge + Math.min(165, innerHeight * .22)
    let index = -1
    chapters.forEach((section, i) => {
      if (section.getBoundingClientRect().top <= cutoff) index = i
    })
    if (limit - scrollY <= 3) index = chapters.length-1
    if (index !== current) {
      links.forEach((link, i) => {
        if (index === i) link.setAttribute('aria-current','location')
        else link.removeAttribute('aria-current')
      })
      current = index
      showChapter(index)
    }
    header.classList.toggle('reading', inPaper)
    header.classList.toggle('scrolling',scrollY > 12)
    progress.style.transform = 'scaleX(' + Math.min(1,Math.max(0,scrollY/(limit||1))) + ')'
  }
  function schedule() {
    if (!scheduled) requestAnimationFrame(highlight)
    scheduled = true
  }
  addEventListener('scroll', schedule, {passive:true})
  new ResizeObserver(schedule).observe(document.body)
  highlight()
  function showMenu(open) {
    header.classList.toggle('open',open)
    menu.setAttribute('aria-expanded',String(open))
  }
  menu.addEventListener('click', () => {
    const open = !header.classList.contains('open')
    showMenu(open)
    if (open) links[0].focus({preventScroll:true})
  })
  mobile.addEventListener('change', () => showMenu(false))
  document.addEventListener('click', e => {
    if (!menu.contains(e.target)) showMenu(false)
  })
  document.addEventListener('focusin', e => {
    if (!header.contains(e.target)) showMenu(false)
  })
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && header.classList.contains('open')) {
      showMenu(false)
      menu.focus({preventScroll:true})
    }
  })
  const theme = $('.theme-switch')
  function updateTheme() {
    theme.title = root.dataset.theme === 'dark' ? 'Use a light cover' : 'Use a dark cover'
    theme.setAttribute('aria-label','Dark cover')
  }
  new MutationObserver(updateTheme).observe(root, {attributes:true,attributeFilter:['data-theme']})
  updateTheme()

  // Keep keyboard control and a way to start the film when autoplay is unavailable.
  const film = $('#cinema-film')
  function toggleFilm() {
    film.toggleAttribute('data-user-paused', !film.paused)
    film.toggleAttribute('data-manual-play', film.paused)
    film.dispatchEvent(new Event('replay-choice', {bubbles:true}))
  }
  film.addEventListener('keydown', e => {
    if (e.code !== 'Space' || e.repeat) return
    e.preventDefault()
    toggleFilm()
  })
  $('.hero-scene').addEventListener('click', () => {
    if (film.paused) toggleFilm()
  })

  // Each dataset retains its own original film elements and interactive 3D viewers.
  const groups=[...document.querySelectorAll('#comparison h3.dataset')]
  const allVideos = $('[data-controls=dataset]')
  const sizes = $('[data-controls=homes]')
  const table = $('#result-benchmark .benchmark:not(.replica)')
  const scrollbox=table.closest('.table-scroll')
  function filter(group, key) {
    group.querySelectorAll('button').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.key === key))
    })
    if (group === allVideos) {
      groups.forEach(h => {
        const hide = key !== 'all' && h.textContent.trim().toLowerCase() !== key
        const films=h.nextElementSibling
        if (hide) films.querySelector('.film[data-exploring] .scene-mode')?.click()
        h.hidden = hide
        films.hidden = hide
      })
    } else {
      // Work from the right so the row-spanning dataset header has no effect on column selection.
      const choice=['small','medium','large'].indexOf(key)
      for (const row of table.rows) {
        const head = row.rowIndex === 0
        const count = head ? 3 : 9
        const from = row.cells.length - count
        for (let i=0; i<count; ++i) {
          const size=head ? i : Math.floor(i/3)
          row.cells[from+i].hidden = choice >= 0 && size !== choice
        }
      }
      table.querySelectorAll('colgroup').forEach((col,i) => {
        col.hidden = i>0 && choice >= 0 && i-1 !== choice
      })
      table.classList.toggle('focused',choice >= 0)
      scrollbox.scrollLeft=0
    }
    schedule()
  }
  for (const row of [sizes,allVideos]) {
    row.addEventListener('click',e => {
      const key=e.target.closest('button')?.dataset.key
      if (key) filter(row,key)
    })
  }
  if (matchMedia('(max-width: 680px)').matches) filter(sizes,'small')

  // A link to one scene must also work after the reader has filtered by dataset.
  addEventListener('hashchange', () => {
    if (!location.hash.startsWith('#scene-')) return
    const item=document.getElementById(location.hash.slice(1))
    if (item?.closest('[hidden]')) {
      filter(allVideos,'all')
      item.scrollIntoView({block:'center'})
    }
  })

  const copy = $('.copy-bib')
  const label = copy.querySelector('span')
  let timer
  copy.addEventListener('click', async () => {
    const code=$('#citation code')
    try {
      await navigator.clipboard.writeText(code.textContent)
      label.textContent='Copied'
    } catch {
      const sel = getSelection(), range = document.createRange()
      range.selectNodeContents(code)
      sel.removeAllRanges()
      sel.addRange(range)
      label.textContent='Text selected'
    }
    clearTimeout(timer)
    timer=setTimeout(()=>label.textContent='Copy BibTeX',2500)
  })

  // A deterministic ribbon of points behind the model. Draw only on resize or a cover change.
  const surface=$('.cloud')
  const ctx=surface.getContext('2d')
  const orbits=$('.orbits')
  function dots() {
    if (!ctx) return
    const w=surface.clientWidth,h=surface.clientHeight
    const scale=Math.min(2,devicePixelRatio||1)
    surface.width=w*scale
    surface.height=h*scale
    ctx.scale(scale,scale)
    const light = root.dataset.theme==='light'
    const compact = w <= 780
    let seed=147
    const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647}
    const colors=light?['#8b66bd','#bd65a8','#8776e2']:['#b294ff','#f099ca','#d5beff']
    function point(x,y,r,opacity,index) {
      ctx.fillStyle=colors[index]
      ctx.globalAlpha=opacity
      ctx.beginPath()
      ctx.arc(x,y,r,0,2*Math.PI)
      ctx.fill()
    }
    for(let i=0;i<w*1.05;++i) {
      const x=rnd(), y=rnd()
      const m=compact ? y : x
      if ((m<.43 || y<.09) && rnd()>.16) continue
      point(x*w,y*h,.27+1.05*rnd()**3,(light ? .34 : .54)*rnd(),i%3)
    }
    // The faint, curved floor uses perspective falloff toward the horizon.
    for(let j=0;j<39;++j) {
      const depth=j/38
      const n= Math.ceil(w/(6.2+4.8*depth))
      for(let i=-5;i<=n+5;++i) {
        const x=(i+.8*depth)/n
        const waves=Math.sin(6.9*x+.78+depth*.75)*.081+Math.cos(4.1*x+depth*1.9)*.066
        const v=(compact ? .92 : .888)+.205*depth+waves*(compact ? .78 : 1.02)-.067*Math.sin(8.5*x-3*depth)
        const weight=(.26+.74*Math.cos(depth*1.53))*(.45+.55*Math.abs(x-.46)*1.78)
        if (v<0 || v>1.01) continue
        const m=Math.max(.08,Math.min(1,(v-(compact ? .72 : .755))*9))
        point(x*w+(.5-rnd())*1.3,v*h+(.5-rnd())*1.3,.6+.6*rnd()+depth*.42,
          (light ? .34 : .58)*weight*m*(.28+.72*rnd()),x+rnd()*.12>.84 ? 1 : i%2===0?0:2)
      }
    }
  }
  new ResizeObserver(dots).observe(surface)
  new MutationObserver(dots).observe(root,{attributes:true,attributeFilter:['data-theme']})
  home.addEventListener('pointermove',e => {
    if(quiet.matches || e.pointerType!=='mouse') return
    const x = (e.clientX / innerWidth - .5)*21
    const y = (e.clientY / innerHeight - .5)*18
    orbits.style.translate = x+'px '+y+'px'
  },{passive:true})
  home.addEventListener('pointerleave',()=>{orbits.style.translate='0 0'})
})()
