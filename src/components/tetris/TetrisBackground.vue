<template>
    <div class="tetris-bg" aria-hidden="true">
        <div class="tetris-bg__haze" />
        <div class="tetris-bg__roam">
            <div class="tetris-bg__perspective">
                <div class="tetris-bg__cage">
                    <svg
                        v-for="(angle, index) in ringAngles"
                        :key="'ring-' + angle"
                        class="tetris-bg__ring"
                        :style="{ transform: 'rotateY(' + angle + 'deg)' }"
                        viewBox="0 0 100 100">
                        <polygon
                            points="50,3 90.7,26.5 90.7,73.5 50,97 9.3,73.5 9.3,26.5"
                            :fill="index % 2 ? 'rgba(5,6,4,.10)' : 'none'"
                            stroke="#050604"
                            stroke-width="1.2" />
                    </svg>
                    <svg class="tetris-bg__ring" style="transform: rotateX(90deg)" viewBox="0 0 100 100">
                        <circle
                            cx="50"
                            cy="50"
                            r="46"
                            fill="none"
                            stroke="#050604"
                            stroke-width=".8"
                            stroke-dasharray="3 4" />
                    </svg>
                    <div class="tetris-bg__cube">
                        <div
                            v-for="face in cubeFaces"
                            :key="face"
                            class="tetris-bg__face"
                            :style="{ transform: face + ' translateZ(135px)' }" />
                    </div>
                    <span
                        v-for="(diamond, index) in diamonds"
                        :key="'diamond-' + index"
                        class="tetris-bg__diamond"
                        :style="diamond" />
                </div>
            </div>
        </div>
        <div class="tetris-bg__veil" />
        <svg class="tetris-bg__grain">
            <filter id="tetrisGrainBg">
                <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch" />
                <feColorMatrix type="saturate" values="0" />
            </filter>
            <rect width="100%" height="100%" filter="url(#tetrisGrainBg)" />
        </svg>
    </div>
</template>

<script lang="ts">
import { Component, Vue } from 'vue-property-decorator'

/** Background of Tetris: warm gradient, haze, grain and the blurred nano object travelling behind */
@Component
export default class TetrisBackground extends Vue {
    ringAngles = [0, 30, 60, 90, 120, 150]

    cubeFaces = [
        'rotateY(0deg)',
        'rotateY(90deg)',
        'rotateY(180deg)',
        'rotateY(-90deg)',
        'rotateX(90deg)',
        'rotateX(-90deg)',
    ]

    diamonds = [
        { left: '-420px', top: '-10px', transform: 'translateZ(0px) rotate(45deg)', animationDuration: '4s' },
        { left: '390px', top: '-250px', transform: 'translateZ(160px) rotate(45deg)', animationDuration: '5s' },
        { left: '-210px', top: '360px', transform: 'translateZ(-220px) rotate(45deg)', animationDuration: '6s' },
        { left: '80px', top: '-450px', transform: 'translateZ(60px) rotate(45deg)', animationDuration: '4.5s' },
        { left: '280px', top: '330px', transform: 'translateZ(-120px) rotate(45deg)', animationDuration: '5.5s' },
        { left: '-380px', top: '-300px', transform: 'translateZ(90px) rotate(45deg)', animationDuration: '6.5s' },
    ]
}
</script>

<style scoped>
.tetris-bg {
    position: absolute;
    inset: 0;
    pointer-events: none;
    overflow: hidden;
}

.tetris-bg__haze {
    position: absolute;
    left: 50%;
    top: 58%;
    width: 1500px;
    height: 900px;
    margin: -450px 0 0 -750px;
    background: radial-gradient(
        50% 50% at 50% 50%,
        rgba(236, 233, 214, 0.3) 0%,
        rgba(200, 198, 176, 0.14) 40%,
        rgba(0, 0, 0, 0) 72%
    );
}

.tetris-bg__roam {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 0;
    height: 0;
    animation: tetris-roam 96s ease-in-out infinite;
}

.tetris-bg__perspective {
    perspective: 1800px;
    width: 0;
    height: 0;
}

.tetris-bg__cage {
    position: relative;
    width: 0;
    height: 0;
    transform-style: preserve-3d;
    animation: tetris-nano-spin 70s linear infinite;
}

.tetris-bg__ring {
    position: absolute;
    left: -380px;
    top: -380px;
    width: 760px;
    height: 760px;
}

.tetris-bg__cube {
    position: absolute;
    width: 0;
    height: 0;
    transform-style: preserve-3d;
    animation: tetris-cube-spin 46s linear infinite;
}

.tetris-bg__face {
    position: absolute;
    left: -135px;
    top: -135px;
    width: 270px;
    height: 270px;
    background: rgba(5, 6, 4, 0.62);
    border: 2px solid #050604;
}

.tetris-bg__diamond {
    position: absolute;
    width: 18px;
    height: 18px;
    background: #050604;
    animation-name: tetris-pulse;
    animation-timing-function: ease-in-out;
    animation-iteration-count: infinite;
}

.tetris-bg__veil {
    position: absolute;
    inset: 0;
    background: linear-gradient(
        180deg,
        rgba(10, 11, 8, 0.55) 0%,
        rgba(30, 31, 24, 0.12) 55%,
        rgba(120, 118, 100, 0.1) 100%
    );
    backdrop-filter: blur(4px);
}

.tetris-bg__grain {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0.16;
    mix-blend-mode: overlay;
}

@keyframes tetris-nano-spin {
    from {
        transform: rotateX(18deg) rotateY(0deg) rotateZ(8deg);
    }
    to {
        transform: rotateX(18deg) rotateY(360deg) rotateZ(8deg);
    }
}

@keyframes tetris-cube-spin {
    from {
        transform: rotateX(0deg) rotateY(0deg) rotateZ(0deg);
    }
    to {
        transform: rotateX(360deg) rotateY(-720deg) rotateZ(360deg);
    }
}

@keyframes tetris-pulse {
    0%,
    100% {
        opacity: 0.55;
    }
    50% {
        opacity: 0.95;
    }
}

@keyframes tetris-roam {
    0% {
        transform: translate(-560px, -160px) scale(0.55);
        filter: blur(20px);
        opacity: 0.38;
    }
    16% {
        transform: translate(80px, -280px) scale(0.7);
        filter: blur(16px);
        opacity: 0.5;
    }
    34% {
        transform: translate(480px, -40px) scale(1.15);
        filter: blur(5px);
        opacity: 0.85;
    }
    50% {
        transform: translate(260px, 260px) scale(0.8);
        filter: blur(13px);
        opacity: 0.58;
    }
    68% {
        transform: translate(-240px, 300px) scale(1.25);
        filter: blur(4px);
        opacity: 0.9;
    }
    84% {
        transform: translate(-600px, 100px) scale(0.6);
        filter: blur(18px);
        opacity: 0.42;
    }
    100% {
        transform: translate(-560px, -160px) scale(0.55);
        filter: blur(20px);
        opacity: 0.38;
    }
}
</style>
