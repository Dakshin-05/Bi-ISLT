import * as THREE from 'three'
import { NormalizedLandmark } from "@mediapipe/tasks-vision"
import KalmanFilter from "kalmanjs"

export const VISIBILITY_THRESHOLD: number = 0.6

export interface FilterParams {
    R?: number
    Q?: number
    oneEuroCutoff?: number
    oneEuroBeta?: number
    type: string
    gaussianSigma?: number
}

// 1D Gaussian Kernel
export const gaussianKernel1d = (function () {
    let sqr2pi = Math.sqrt(2 * Math.PI)

    return function gaussianKernel1d(size: number, sigma: number) {
        let width = (size / 2) | 0
        let kernel = new Array(width * 2 + 1)
        let norm = 1.0 / (sqr2pi * sigma)
        let coefficient = 2 * sigma * sigma
        let total = 0
        let x

        for (x = -width; x <= width; x++) {
            total += kernel[width + x] = norm * Math.exp(-x * x / coefficient)
        }

        for (x = 0; x < kernel.length; x++) {
            kernel[x] /= total
        }

        return kernel
    }
}())

/*
 * Converted from https://github.com/jaantollander/OneEuroFilter.
 * Adapted for Three.js Vector3
 */
export class OneEuroVectorFilter {
    constructor(
        public t_prev: number,
        public x_prev: THREE.Vector3,
        private dx_prev = new THREE.Vector3(),
        public min_cutoff = 1.0,
        public beta = 0.0,
        public d_cutoff = 1.0
    ) {
    }

    private static smoothing_factor(t_e: number, cutoff: number) {
        const r = 2 * Math.PI * cutoff * t_e
        return r / (r + 1)
    }

    private static exponential_smoothing(a: number, x: THREE.Vector3, x_prev: THREE.Vector3) {
        return x.clone().multiplyScalar(a).add(x_prev.clone().multiplyScalar(1 - a))
    }

    public next(t: number, x: THREE.Vector3): THREE.Vector3 {
        // Guard: if input is invalid → return previous (or zero)
        if (!x || isNaN(x.x) || isNaN(x.y) || isNaN(x.z)) {
            return this.x_prev?.clone() ?? new THREE.Vector3()
        }

        const t_e = t - this.t_prev

        // First call: just accept current value (no derivative yet)
        if (this.t_prev === 0 || !this.x_prev) {
            this.x_prev = x.clone()
            this.dx_prev = new THREE.Vector3()
            this.t_prev = t
            return x.clone()
        }

        // Normal case
        const a_d = OneEuroVectorFilter.smoothing_factor(t_e, this.d_cutoff)
        const dx = x.clone().sub(this.x_prev).multiplyScalar(1 / t_e)
        const dx_hat = OneEuroVectorFilter.exponential_smoothing(a_d, dx, this.dx_prev)

        const cutoff = this.min_cutoff + this.beta * dx_hat.length()
        const a = OneEuroVectorFilter.smoothing_factor(t_e, cutoff)
        const x_hat = OneEuroVectorFilter.exponential_smoothing(a, x, this.x_prev)

        this.x_prev = x_hat
        this.dx_prev = dx_hat
        this.t_prev = t

        return x_hat
    }
}

export class KalmanVectorFilter {
    private readonly kalmanFilterX
    private readonly kalmanFilterY
    private readonly kalmanFilterZ
    
    constructor(
        public R = 0.1,
        public Q = 3,
    ) {
        this.kalmanFilterX = new KalmanFilter({ Q: Q, R: R })
        this.kalmanFilterY = new KalmanFilter({ Q: Q, R: R })
        this.kalmanFilterZ = new KalmanFilter({ Q: Q, R: R })
    }

    public next(t: number, vec: THREE.Vector3) {
        if (!vec || isNaN(vec.x) || isNaN(vec.y) || isNaN(vec.z)) {
            return new THREE.Vector3()
        }

        const newValues = [
            this.kalmanFilterX.filter(vec.x),
            this.kalmanFilterY.filter(vec.y),
            this.kalmanFilterZ.filter(vec.z),
        ]

        return new THREE.Vector3(newValues[0], newValues[1], newValues[2])
    }
}

export class GaussianVectorFilter {
    private _values: THREE.Vector3[] = []
    get values(): THREE.Vector3[] {
        return this._values
    }
    private readonly kernel: number[]

    constructor(
        public readonly size: number,
        private readonly sigma: number
    ) {
        if (size < 2) throw RangeError("Filter size too short")
        this.size = Math.floor(size)
        this.kernel = gaussianKernel1d(size, sigma)
    }

    public push(v: THREE.Vector3) {
        this.values.push(v)

        if (this.values.length === this.size + 1) {
            this.values.shift()
        } else if (this.values.length > this.size + 1) {
            console.warn(`Internal queue has length longer than size: ${this.size}`)
            this.values.slice(-this.size)
        }
    }

    public reset() {
        this.values.length = 0
    }

    public apply() {
        if (this.values.length !== this.size) return new THREE.Vector3()
        const ret = new THREE.Vector3()
        const len0 = ret.length()
        
        for (let i = 0; i < this.size; ++i) {
            ret.add(this.values[i].clone().multiplyScalar(this.kernel[i]))
        }
        
        const len1 = ret.length()
        // Normalize to original length
        if (len1 !== 0) {
            ret.multiplyScalar(len0 / len1)
        }

        return ret
    }
}

export class EuclideanHighPassFilter {
    private _value: THREE.Vector3 = new THREE.Vector3()
    get value(): THREE.Vector3 {
        return this._value
    }

    constructor(
        private readonly threshold: number
    ) {}

    public update(v: THREE.Vector3) {
        if (this.value.distanceTo(v) > this.threshold) {
            this._value = v
        }
    }

    public reset() {
        this._value = new THREE.Vector3()
    }
}

export const normalizedLandmarkToVector = (
    l: NormalizedLandmark,
    scaling = 1.,
    reverseY = false
) => {
    return new THREE.Vector3(
        l.x * scaling,
        reverseY ? -l.y * scaling : l.y * scaling,
        l.z * scaling
    )
}

export class FilteredLandmarkVector {
    private mainFilter: OneEuroVectorFilter | KalmanVectorFilter
    private readonly gaussianVectorFilter: GaussianVectorFilter | null = null

    private _t = 0
    get t(): number {
        return this._t
    }

    set t(value: number) {
        this._t = value
    }

    private _pos = new THREE.Vector3()
    get pos(): THREE.Vector3 {
        return this._pos
    }

    public visibility: number | undefined = 0

    constructor(
        params: FilterParams = {
            oneEuroCutoff: 0.01,
            oneEuroBeta: 0,
            type: 'OneEuro'
        }
    ) {
        if (params.type === "Kalman")
            this.mainFilter = new KalmanVectorFilter(params.R, params.Q)
        else if (params.type === "OneEuro")
            this.mainFilter = new OneEuroVectorFilter(
                this.t,
                this.pos,
                new THREE.Vector3(),
                params.oneEuroCutoff,
                params.oneEuroBeta)
        else
            throw Error("Wrong filter type!")
        
        if (params.gaussianSigma)
            this.gaussianVectorFilter = new GaussianVectorFilter(5, params.gaussianSigma)
    }

    public updatePosition(pos: THREE.Vector3, visibility?: number) {
        this.t += 1

        // Face Mesh has no visibility
        if (visibility === undefined || visibility > VISIBILITY_THRESHOLD) {
            pos = this.mainFilter.next(this.t, pos)

            if (this.gaussianVectorFilter) {
                this.gaussianVectorFilter.push(pos)
                pos = this.gaussianVectorFilter.apply()
            }

            this._pos = pos
            this.visibility = visibility
        }
    }
}